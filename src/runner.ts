import { chromium, Browser, BrowserContext, Page, devices } from 'playwright';
import { EventEmitter } from 'events';
import fs from 'fs';
import path from 'path';

import { headerTests } from './tests/header.test';
import { homepageTests } from './tests/homepage.test';
import { profileTests } from './tests/profile.test';
import { sportsGameTests } from './tests/sports-game.test';
import { sidebarTests } from './tests/sidebar.test';
import { footerTests } from './tests/footer.test';

// =====================================================================
// 基本設定
// =====================================================================

// 可在 UI 下拉切換的測試目標清單（第一筆是預設值）
export const BASE_URLS = [
  'https://localhost:9527/',
  'https://okbet-v1.cxsport.net/',
  'https://phuat.abaoooiap.com/',
] as const;
export type BaseUrl = (typeof BASE_URLS)[number];
export const DEFAULT_BASE_URL: BaseUrl = BASE_URLS[0];

// 各目標站點的「快速登入 token」：進站時帶 ?token=<token> 即可登入（ok-web store/index.ts 會
// set_g_token + 存 localStorage）。供 requiresLogin 測試用，免去手動 OTP。
// 注意：token 會過期，失效時請更新此處或設環境變數 QA_LOGIN_TOKEN（覆寫目前目標的 token）。
const LOGIN_TOKENS: Partial<Record<BaseUrl, string>> = {
  'https://localhost:9527/':
    '5gp43WvNFsoz%2FQLOeDitEEjJhsFulA9KIlNwbwU5fytCgrHKJaHriwEQaMM%3D',
};

/** 取得目前目標可用的登入 token（環境變數優先），沒有則回 undefined。 */
export function loginTokenFor(baseUrl: string): string | undefined {
  return process.env.QA_LOGIN_TOKEN || LOGIN_TOKENS[baseUrl as BaseUrl];
}

export const HEADLESS = false;
export const SLOW_MO = 400;

// 主流程文件以 H5 行動版為主，預設使用 iPhone 模擬
export const VIEWPORT = devices['iPhone 13'].viewport;
export const USER_AGENT = devices['iPhone 13'].userAgent;

// 工具設定檔（記錄目前選的 baseURL，重啟後仍生效）
const CONFIG_PATH = path.resolve(process.cwd(), '.qa-config.json');

// 將 URL 轉成檔名安全字串，給「每個目標一份 auth state」用
function urlToSlug(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/[^a-zA-Z0-9]/g, '_').replace(/_+$/, '');
}

function authStatePathFor(url: string): string {
  return path.resolve(process.cwd(), `.qa-auth-state-${urlToSlug(url)}.json`);
}

function loadConfigBaseUrl(): BaseUrl {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const raw = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
      if (typeof raw?.baseURL === 'string' && (BASE_URLS as readonly string[]).includes(raw.baseURL)) {
        return raw.baseURL as BaseUrl;
      }
    }
  } catch {
    /* fall through to default */
  }
  return DEFAULT_BASE_URL;
}

function saveConfigBaseUrl(url: BaseUrl): void {
  try {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify({ baseURL: url }, null, 2));
  } catch {
    /* ignore */
  }
}

// =====================================================================
// 型別定義
// =====================================================================

export type TestStatus = 'pending' | 'running' | 'passed' | 'failed' | 'skipped';

/**
 * 測試從內部主動標記為 skipped 用的 sentinel 例外。
 * 例：後台條件未開啟（pointSystemOpen 關了 → Points Mall 不會出現），
 * 此時不應該算 fail 也不該算 pass，要顯示為「跳過」。
 *
 * 用法：throw new SkipTest('原因說明');
 */
export class SkipTest extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = 'SkipTest';
  }
}

export interface TestContext {
  baseURL: string;
  log: (msg: string) => void;
}

export interface TestCase {
  id: string;
  category: string;     // 大分類（左欄）：例如 "Header"、"登入"、"註冊"
  topic: string;        // 中分類（中欄）：例如 "登入/領取奖励按钮"
  checkPoint: string;   // 檢查點（右欄）：例如 "點擊正常跳轉登入頁"
  requiresLogin?: boolean;
  run: (page: Page, ctx: TestContext) => Promise<void>;
}

export interface TestResult {
  id: string;
  status: TestStatus;
  durationMs: number;
  error?: string;
  logs: string[];
}

// =====================================================================
// 測試案例彙整
// =====================================================================

export const testCases: TestCase[] = [
  ...headerTests,
  ...homepageTests,
  ...profileTests,
  ...sportsGameTests,
  ...sidebarTests,
  ...footerTests,
];

// =====================================================================
// 測試執行器
// =====================================================================

export interface RunnerEvents {
  log: (payload: { testId: string; msg: string }) => void;
  status: (payload: { testId: string; status: TestStatus }) => void;
  result: (payload: { testId: string; result: TestResult }) => void;
  done: () => void;
}

export class TestRunner extends EventEmitter {
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private page: Page | null = null;
  /** runAll 用：被外部要求中止 */
  private stopRequested = false;
  /** 目前的測試目標 URL（可由 UI 切換） */
  private baseUrl: BaseUrl = loadConfigBaseUrl();

  on<K extends keyof RunnerEvents>(event: K, listener: RunnerEvents[K]): this {
    return super.on(event, listener);
  }

  emit<K extends keyof RunnerEvents>(event: K, ...args: Parameters<RunnerEvents[K]>): boolean {
    return super.emit(event, ...args);
  }

  /** 通知執行迴圈在下個測試前停下；不會強制中斷目前正在跑的測試。 */
  requestStop(): void {
    this.stopRequested = true;
  }

  /** 取得目前 baseURL */
  getBaseUrl(): BaseUrl {
    return this.baseUrl;
  }

  /** 取得可選 baseURL 清單 */
  getAvailableBaseUrls(): readonly string[] {
    return BASE_URLS;
  }

  /**
   * 切換 baseURL；不同網站 cookies 不相容，會關掉 browser/context 重置，
   * 之後下次跑測試會用新 URL 對應的 auth state 檔案重新建 context。
   */
  async setBaseUrl(url: string): Promise<void> {
    if (!(BASE_URLS as readonly string[]).includes(url)) {
      throw new Error(`未知的目標 URL：${url}`);
    }
    if (url === this.baseUrl) return;
    await this.closeBrowser();
    this.baseUrl = url as BaseUrl;
    saveConfigBaseUrl(this.baseUrl);
  }

  /** 是否有「目前 baseURL 對應」的已儲存登入工作階段 */
  hasAuthState(): boolean {
    return fs.existsSync(authStatePathFor(this.baseUrl));
  }

  /** 把目前 context 的 cookies + localStorage 存到磁碟，供下次啟動使用 */
  async saveAuthState(): Promise<void> {
    if (!this.context) {
      throw new Error('瀏覽器尚未啟動，無法儲存登入工作階段。請先執行任何一個測試或開啟登入頁。');
    }
    await this.context.storageState({ path: authStatePathFor(this.baseUrl) });
  }

  /** 刪除已儲存的登入工作階段檔。若有目前 context 則一併清掉 cookies。 */
  async clearAuthState(): Promise<void> {
    const p = authStatePathFor(this.baseUrl);
    if (fs.existsSync(p)) {
      fs.unlinkSync(p);
    }
    if (this.context) {
      await this.context.clearCookies().catch(() => undefined);
    }
  }

  private async ensureBrowser(): Promise<BrowserContext> {
    // 若 QA 手動關掉 Playwright 視窗，browser 變 disconnected，但 ref 還在；
    // 在這先清掉，下面就會自動重建。
    if (this.browser && !this.browser.isConnected()) {
      this.browser = null;
      this.context = null;
      this.page = null;
    }

    if (!this.browser) {
      this.browser = await chromium.launch({
        headless: HEADLESS,
        slowMo: SLOW_MO,
      });
      this.browser.on('disconnected', () => {
        this.browser = null;
        this.context = null;
        this.page = null;
      });
      // 重建 browser → context / page 一定也得重來
      this.context = null;
      this.page = null;
    }

    if (!this.context) {
      this.context = await this.browser.newContext({
        viewport: VIEWPORT,
        userAgent: USER_AGENT,
        locale: 'zh-TW',
        ignoreHTTPSErrors: true,
        // 若磁碟上有上次儲存的工作階段就直接載入（cookies + localStorage）
        storageState: this.hasAuthState() ? authStatePathFor(this.baseUrl) : undefined,
      });
      this.context.on('close', () => {
        this.context = null;
        this.page = null;
      });
      // context 重建 → page 也得換
      this.page = null;
    }

    return this.context;
  }

  /**
   * 取得「整個工具共用」的 page。整套測試只用同一個 page，
   * 這樣登入狀態、PAGCOR 同意彈窗、URL 等都會自然累積，避免每個 test
   * 都要重新登入導致被反詐機制擋下。
   *
   * 容錯：若 context 已被外部關閉但 ref 還沒被事件清掉（例如 disconnect
   * 事件還在排隊），newPage 會丟「Target page, context or browser has been closed」。
   * 偵測到就強制把 browser/context/page 全部歸零後重建一次。
   */
  private async ensurePage(): Promise<Page> {
    if (this.page && !this.page.isClosed()) return this.page;

    try {
      const context = await this.ensureBrowser();
      this.page = await context.newPage();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/closed|disconnected|Target.*page.*context.*browser/i.test(msg)) {
        // 強制全部重建
        this.page = null;
        this.context = null;
        if (this.browser) {
          await this.browser.close().catch(() => undefined);
          this.browser = null;
        }
        const context = await this.ensureBrowser();
        this.page = await context.newPage();
      } else {
        throw err;
      }
    }

    this.page.setDefaultTimeout(15000);
    this.page.setDefaultNavigationTimeout(30000);
    return this.page;
  }

  /** 開一個 Playwright 視窗讓 QA 手動登入（不會自動關閉） */
  async openManualLogin(): Promise<void> {
    const page = await this.ensurePage();
    await page.goto(this.baseUrl, { waitUntil: 'domcontentloaded' }).catch(() => undefined);
  }

  async closeBrowser(): Promise<void> {
    // 同時通知 runAll 中止，避免下一個測試又把瀏覽器拉起來
    this.stopRequested = true;
    if (this.page) {
      await this.page.close().catch(() => undefined);
      this.page = null;
    }
    if (this.context) {
      await this.context.close().catch(() => undefined);
      this.context = null;
    }
    if (this.browser) {
      await this.browser.close().catch(() => undefined);
      this.browser = null;
    }
  }

  async runOne(testCase: TestCase): Promise<TestResult> {
    const logs: string[] = [];
    const log = (msg: string) => {
      const line = `[${new Date().toLocaleTimeString()}] ${msg}`;
      logs.push(line);
      this.emit('log', { testId: testCase.id, msg: line });
    };

    this.emit('status', { testId: testCase.id, status: 'running' });
    const start = Date.now();

    // 需登入的測試：有「已儲存工作階段」或「該目標設定了登入 token」其一即可放行
    // （token 模式下，測試會在開頭呼叫 ensureLogin 自動帶 ?token= 登入）。
    if (testCase.requiresLogin && !this.hasAuthState() && !loginTokenFor(this.baseUrl)) {
      log('尚未儲存登入工作階段、也未設定登入 token，此測試需登入，已跳過。');
      log('提示：請點工具上方「🪟 開啟手動登入」完成登入後再點「💾 儲存工作階段」，或於 runner.ts 設定 LOGIN_TOKENS。');
      const result: TestResult = {
        id: testCase.id,
        status: 'skipped',
        durationMs: Date.now() - start,
        logs,
      };
      this.emit('status', { testId: testCase.id, status: 'skipped' });
      this.emit('result', { testId: testCase.id, result });
      return result;
    }

    try {
      // 整套測試共用同一個 page；若已有 page 就直接用，這樣登入狀態會持續到下一個 test。
      const page = await this.ensurePage();

      log(`開啟測試: ${testCase.category} / ${testCase.topic} → ${testCase.checkPoint}`);

      await testCase.run(page, {
        baseURL: this.baseUrl,
        log,
      });

      log('測試通過 ✅');
      const result: TestResult = {
        id: testCase.id,
        status: 'passed',
        durationMs: Date.now() - start,
        logs,
      };
      this.emit('status', { testId: testCase.id, status: 'passed' });
      this.emit('result', { testId: testCase.id, result });
      return result;
    } catch (err) {
      // 主動 skip（後台條件不滿足等場景）
      if (err instanceof SkipTest) {
        log(`測試已跳過 ⏭ ：${err.message}`);
        const result: TestResult = {
          id: testCase.id,
          status: 'skipped',
          durationMs: Date.now() - start,
          logs,
        };
        this.emit('status', { testId: testCase.id, status: 'skipped' });
        this.emit('result', { testId: testCase.id, result });
        return result;
      }

      const message = err instanceof Error ? err.message : String(err);
      log(`測試失敗 ❌: ${message}`);
      const result: TestResult = {
        id: testCase.id,
        status: 'failed',
        durationMs: Date.now() - start,
        error: message,
        logs,
      };
      this.emit('status', { testId: testCase.id, status: 'failed' });
      this.emit('result', { testId: testCase.id, result });
      return result;
    }
    // 不在 finally 關 page — 讓登入狀態 / Cookie / DOM 自然延續到下個 test，
    // 若需要重置，QA 可在 UI 點「停止／重置」按鈕（呼叫 closeBrowser）。
  }

  async runAll(): Promise<TestResult[]> {
    this.stopRequested = false;
    const results: TestResult[] = [];
    for (const tc of testCases) {
      if (this.stopRequested) {
        // 把還沒跑到的測試保留在 pending（不動），讓 QA 看得到哪些被中止
        break;
      }
      const r = await this.runOne(tc);
      results.push(r);
    }
    this.emit('done');
    return results;
  }
}

// =====================================================================
// 共用輔助函式
// =====================================================================

/**
 * 開啟首頁並等待版面初始化完成；同時主動關閉所有彈窗（PAGCOR / 活動）。
 * 個別測試呼叫此函式後不必再次手動 dismissPopups，但「導航之後」仍應再呼叫一次
 * waitAndDismissPopups（彈窗會在每個新頁面重新出現）。
 */
export async function gotoHome(page: Page, ctx: TestContext): Promise<void> {
  await page.goto(ctx.baseURL, { waitUntil: 'domcontentloaded' });
  await page
    .waitForSelector('header, #header_custom, [class*="banner"], [class*="Header"], [class*="floatTop"]', {
      timeout: 15000,
    })
    .catch(() => undefined);
  await page.waitForTimeout(800);
  await hideDevOverlays(page);
  await dismissPopups(page);
}

/** 判斷目前頁面是否已登入（有頭像 / 餘額、且無 guest 登入鈕）。 */
async function isLoggedIn(page: Page): Promise<boolean> {
  return page
    .evaluate(() => {
      const hasLoginBtn = !!document.querySelector('[class*="loginBtn"]');
      const hasAvatar = !!document.querySelector('[class*="avatarWrap"], [class*="avatar"]');
      const token = (() => {
        try {
          return !!localStorage.getItem('token');
        } catch {
          return false;
        }
      })();
      return (hasAvatar || token) && !hasLoginBtn;
    })
    .catch(() => false);
}

/**
 * 確保已登入（requiresLogin 測試在開頭呼叫）。idempotent：已登入就直接返回；
 * 否則帶 ?token=<token> 進站建立登入態並等待生效。若該目標沒有設定 token 則丟 SkipTest。
 */
export async function ensureLogin(page: Page, ctx: TestContext): Promise<void> {
  if (await isLoggedIn(page)) return;
  const token = loginTokenFor(ctx.baseURL);
  if (!token) {
    throw new SkipTest('此目標未設定登入 token（runner.ts LOGIN_TOKENS 或環境變數 QA_LOGIN_TOKEN）');
  }
  const sep = ctx.baseURL.includes('?') ? '&' : '?';
  await page.goto(`${ctx.baseURL}${sep}token=${token}`, { waitUntil: 'domcontentloaded' });
  // 等登入態生效
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline) {
    if (await isLoggedIn(page)) break;
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(500);
  await hideDevOverlays(page);
  await dismissPopups(page);
  if (!(await isLoggedIn(page))) {
    throw new Error('帶 token 進站後仍未進入登入態，token 可能已過期，請更新。');
  }
}

/**
 * 隱藏只在 dev 模式注入、會攔截點擊的除錯浮層（vConsole，位於右下角，會擋住底部導航最右側的項目）。
 * production 站點沒有 #__vconsole，選擇器不命中即無副作用。
 */
export async function hideDevOverlays(page: Page): Promise<void> {
  await page
    .addStyleTag({ content: '#__vconsole{display:none!important}' })
    .catch(() => undefined);
}

/**
 * 任何導航結束後呼叫：等版面穩定，並把可能出現的彈窗關掉。
 *   - 點擊登入按鈕跳到 /m/login 後 → 呼叫此函式
 *   - 點擊個人中心跳到 /m/user 後 → 呼叫此函式
 *   - 任何 click → wait → 進入新畫面 的場景
 */
export async function waitAndDismissPopups(page: Page, settleMs = 800): Promise<void> {
  await page.waitForTimeout(settleMs);
  await hideDevOverlays(page);
  await dismissPopups(page);
}

/**
 * 處理 PAGCOR 年齡 / 使用條款同意彈窗（"Please Read Our Terms of Use ..."）。
 * 行為：最多 poll 5 秒等 Agree 按鈕出現，點一次就回傳；點不到也不卡住。
 */
const AGREE_SELECTORS = [
  'button:text-is("Agree")',
  'button:has-text("Agree")',
  '.ant-btn:has-text("Agree")',
  '[role="button"]:has-text("Agree")',
  'button:has-text("Accept")',
  'button:has-text("同意")',
  'button:has-text("我同意")',
];

/**
 * 一次性嘗試關閉 PAGCOR 條款同意彈窗（ModalRules）或 Agree 類同意鈕；有實際動作回 true。
 * ModalRules：底部「Proceed/继续」鈕（class 含 proceed），disabled={!allSelected}，
 * 未自動全選時要先點勾選框（class 含 checkIcon）再點 Proceed。
 * 注意：另一顆「Exit」鈕會導去 google，務必只點 proceed。
 */
async function tryCloseRules(page: Page): Promise<boolean> {
  const proceed = page.locator('[class*="rulesWrap"] [class*="proceed"]').first();
  if ((await proceed.count().catch(() => 0)) && (await proceed.isVisible().catch(() => false))) {
    if (await proceed.isDisabled().catch(() => false)) {
      await page
        .locator('[class*="rulesWrap"] [class*="checkIcon"]')
        .first()
        .click({ timeout: 1500, force: true })
        .catch(() => undefined);
      await page.waitForTimeout(300);
    }
    await proceed.click({ timeout: 1500, force: true }).catch(() => undefined);
    await page.waitForTimeout(500);
    return true;
  }
  for (const sel of AGREE_SELECTORS) {
    const btn = page.locator(sel).first();
    if (!(await btn.count().catch(() => 0))) continue;
    if (!(await btn.isVisible().catch(() => false))) continue;
    const ok = await btn.click({ timeout: 1500 }).then(
      () => true,
      () => false,
    );
    if (!ok) {
      await btn.click({ timeout: 1500, force: true }).catch(() => undefined);
    }
    await page.waitForTimeout(500);
    return true;
  }
  return false;
}

export async function dismissAgeGate(page: Page): Promise<void> {
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    if (await tryCloseRules(page)) return;
    await page.waitForTimeout(200);
  }
}

/**
 * 排除「不可被誤點」的常見區塊（header / 側邊欄 / 底部導航 / footer），
 * 例如側邊欄的折疊按鈕圖片是 `icon_sidebar_close_new.png`，src 裡含 close
 * 但它不是彈窗關閉鈕，誤點會把側邊欄打開。
 */
async function isInsideForbiddenRegion(handle: import('playwright').Locator): Promise<boolean> {
  return handle
    .evaluate((el: Element) => {
      const FORBIDDEN = [
        'header',
        '#header_custom',
        '#globalSideMenu',
        '[class*="sideMenu" i]',
        '[class*="Sidebar" i]',
        '[class*="LeftSidebar" i]',
        '[class*="drawer" i]',
        '.foot-nav',
        '[class*="BottomNav" i]',
        '[class*="footer" i]',
      ];
      for (const sel of FORBIDDEN) {
        if (el.closest(sel)) return true;
      }
      return false;
    })
    .catch(() => false);
}

/**
 * 點擊彈窗的關閉鈕。多輪迴圈，一次處理掉首頁堆疊的活動彈窗。
 *
 * 安全策略：
 *   - 只在「彈窗類容器（dialog / modal / popup …）」內找關閉鈕
 *   - 即使在容器內，若元素位在 header / 側邊欄 / 底部導航內就跳過
 *   - 避免誤觸把側邊欄打開、把底部按鈕誤按
 */
export async function dismissPopups(page: Page): Promise<void> {
  // 彈窗類容器：只在這些元素內部尋找關閉鈕
  const POPUP_CONTAINERS = [
    '[role="dialog"]:visible',
    '[class*="Modal"]:visible',
    '[class*="modal"]:visible',
    '[class*="popup" i]:visible',
    '[class*="Popup"]:visible',
    '[class*="Dialog"]:visible',
    '[class*="dialog"]:visible',
    '[class*="overlay" i][class*="open" i]:visible',
    '[class*="HomePopup" i]:visible',
    '[class*="ActivityPopup" i]:visible',
    '[class*="EasterHoliday" i]:visible',
    '[class*="NewcomerDeposit" i]:visible',
  ];

  // 容器內的關閉鈕候選
  const CLOSE_IN_CONTAINER = [
    'img[src*="close" i]',
    'img[alt*="close" i]',
    'button:has(img[src*="close" i])',
    'div[role="button"]:has(img[src*="close" i])',
    'a:has(img[src*="close" i])',
    'button[aria-label*="close" i]',
    'button[aria-label*="關閉"]',
    '[aria-label*="close" i][role="button"]',
    'button:text-is("×")',
    'button:text-is("✕")',
    'button:text-is("X")',
    'span:text-is("×")',
    '[class*="closeIcon"]',
    '[class*="close-icon"]',
    '[class*="closeBtn"]',
    '[class*="close-btn"]',
    '[class*="CloseIcon"]',
    '[class*="CloseBtn"]',
    '[class*="close"][role="button"]',
    'button:has-text("稍後再說")',
    'button:has-text("略過")',
    'button:has-text("下次再說")',
    'button:has-text("關閉")',
    'button:has-text("Skip")',
    'button:has-text("Close")',
  ];

  // 改版後本站（含本地 dev）的彈窗是「佇列式 + 延遲冒出」：關掉一個下一個才出現，
  // 且活動彈窗可能在進站數秒後才掛載。因此採「耐心輪詢」：最多 ~12 秒，連續兩輪沒東西可關
  // 且已跑滿 5 秒才退出，確保延遲冒出的佇列彈窗也被清掉。
  const start = Date.now();
  const deadline = start + 12000;
  let emptyRounds = 0;
  while (Date.now() < deadline) {
    let acted = false;

    // 1) PAGCOR 條款同意彈窗（ModalRules）：proceed 鈕（含勾選邏輯）。單次檢查，由外層迴圈提供耐心。
    if (await tryCloseRules(page)) acted = true;

    // 2) custom-content（src/model/ui/useModal 的全螢幕活動彈窗，如公告/新人禮/Jackpot 通知）：
    //    背景點擊預設不關（bgClose=false），靠右上角 close-button 關。
    for (const sel of [
      '[class*="custom-content"] [class*="close-button"]',
      '[class*="custom-content"] [class*="closeButton"]',
      '[class*="custom-content"] [class*="closeIcon"]',
      '[class*="custom-content"] img[src*="close" i]',
    ]) {
      const btn = page.locator(sel).first();
      if ((await btn.count().catch(() => 0)) && (await btn.isVisible().catch(() => false))) {
        await btn.click({ timeout: 1200, force: true }).catch(() => undefined);
        acted = true;
        await page.waitForTimeout(450);
        break;
      }
    }

    // 3) antd Modal（FrontPageModal 等）內建關閉鈕
    if (!acted) {
      const antClose = page.locator('.ant-modal-wrap:visible .ant-modal-close').first();
      if ((await antClose.count().catch(() => 0)) && (await antClose.isVisible().catch(() => false))) {
        await antClose.click({ timeout: 1200, force: true }).catch(() => undefined);
        acted = true;
        await page.waitForTimeout(450);
      }
    }

    // 4) DownloadGuideModal 底部抽屜的關閉
    if (!acted) {
      const dl = page.locator('[class*="DownloadGuideModal"] [class*="close"]').first();
      if ((await dl.count().catch(() => 0)) && (await dl.isVisible().catch(() => false))) {
        await dl.click({ timeout: 1200, force: true }).catch(() => undefined);
        acted = true;
        await page.waitForTimeout(450);
      }
    }

    // 5) 泛用容器關閉鈕（保留原本的 header/側邊欄/底部導航 forbidden 防護）
    if (!acted) {
      outer: for (const containerSel of POPUP_CONTAINERS) {
        const containers = page.locator(containerSel);
        const cCount = await containers.count().catch(() => 0);
        for (let ci = 0; ci < cCount; ci += 1) {
          const container = containers.nth(ci);
          if (!(await container.isVisible().catch(() => false))) continue;
          if (await isInsideForbiddenRegion(container)) continue;
          for (const closeSel of CLOSE_IN_CONTAINER) {
            const btn = container.locator(closeSel).first();
            if (!(await btn.count().catch(() => 0))) continue;
            if (!(await btn.isVisible().catch(() => false))) continue;
            if (await isInsideForbiddenRegion(btn)) continue;
            const box = await btn.boundingBox().catch(() => null);
            if (box && (box.width > 200 || box.height > 200)) continue;
            await btn.click({ timeout: 1200, force: true }).catch(() => undefined);
            acted = true;
            await page.waitForTimeout(400);
            break outer;
          }
        }
      }
    }

    if (acted) {
      emptyRounds = 0;
      continue;
    }

    emptyRounds += 1;
    if (emptyRounds >= 2 && Date.now() - start > 5000) break;
    await page.keyboard.press('Escape').catch(() => undefined);
    await page.waitForTimeout(500);
  }
}

/**
 * 輪詢「直到 targetSelector 真的可點（沒有被彈窗遮罩攔截）」。
 * 每輪會嘗試關閉當前最上層的彈窗（沿用 dismissPopups 的策略）。點擊型測試在 click 前呼叫，
 * 可避免被延遲冒出的佇列彈窗攔截而逾時。回傳是否成功讓 target 變為可點。
 */
export async function clearOverlays(page: Page, targetSelector: string, timeoutMs = 12000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const clickable = await page
      .evaluate((sel) => {
        const t = document.querySelector(sel);
        if (!t) return false;
        const r = t.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return false;
        const el = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return !!el && (el === t || t.contains(el) || el.contains(t));
      }, targetSelector)
      .catch(() => false);
    if (clickable) return true;
    await dismissPopups(page);
    await page.waitForTimeout(300);
  }
  return false;
}

/** 嘗試多個 locator，回傳第一個 visible 的；都找不到回傳 null */
export async function firstVisible(
  page: Page,
  selectors: string[],
  timeoutMs = 8000,
): Promise<{ selector: string; index: number } | null> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    for (const sel of selectors) {
      const loc = page.locator(sel);
      const count = await loc.count().catch(() => 0);
      for (let i = 0; i < count; i += 1) {
        if (await loc.nth(i).isVisible().catch(() => false)) {
          return { selector: sel, index: i };
        }
      }
    }
    await page.waitForTimeout(250);
  }
  return null;
}

/** 確認任一選擇器命中可見元素，否則丟出錯誤 */
export async function expectVisible(
  page: Page,
  selectors: string[],
  description: string,
  timeoutMs = 8000,
): Promise<void> {
  const found = await firstVisible(page, selectors, timeoutMs);
  if (!found) {
    throw new Error(`找不到「${description}」（試過 ${selectors.length} 種選擇器都沒有 visible 元素）`);
  }
}
