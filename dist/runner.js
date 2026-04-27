"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TestRunner = exports.testCases = exports.SkipTest = exports.USER_AGENT = exports.VIEWPORT = exports.SLOW_MO = exports.HEADLESS = exports.BASE_URL = void 0;
exports.gotoHome = gotoHome;
exports.waitAndDismissPopups = waitAndDismissPopups;
exports.dismissAgeGate = dismissAgeGate;
exports.dismissPopups = dismissPopups;
exports.firstVisible = firstVisible;
exports.expectVisible = expectVisible;
const playwright_1 = require("playwright");
const events_1 = require("events");
const header_test_1 = require("./tests/header.test");
const login_test_1 = require("./tests/login.test");
const homepage_test_1 = require("./tests/homepage.test");
const profile_test_1 = require("./tests/profile.test");
const sports_game_test_1 = require("./tests/sports-game.test");
const sidebar_test_1 = require("./tests/sidebar.test");
const footer_test_1 = require("./tests/footer.test");
// =====================================================================
// 基本設定
// =====================================================================
exports.BASE_URL = 'https://okbet-v1.cxsport.net/';
exports.HEADLESS = false;
exports.SLOW_MO = 400;
// 主流程文件以 H5 行動版為主，預設使用 iPhone 模擬
exports.VIEWPORT = playwright_1.devices['iPhone 13'].viewport;
exports.USER_AGENT = playwright_1.devices['iPhone 13'].userAgent;
// 測試帳號預設讀環境變數，但可由 UI 動態覆寫（透過 TestRunner.setCredentials）
const ENV_USERNAME = process.env.QA_USERNAME ?? '';
const ENV_PASSWORD = process.env.QA_PASSWORD ?? '';
/**
 * 測試從內部主動標記為 skipped 用的 sentinel 例外。
 * 例：後台條件未開啟（pointSystemOpen 關了 → Points Mall 不會出現），
 * 此時不應該算 fail 也不該算 pass，要顯示為「跳過」。
 *
 * 用法：throw new SkipTest('原因說明');
 */
class SkipTest extends Error {
    constructor(reason) {
        super(reason);
        this.name = 'SkipTest';
    }
}
exports.SkipTest = SkipTest;
// =====================================================================
// 測試案例彙整
// =====================================================================
exports.testCases = [
    ...header_test_1.headerTests,
    ...login_test_1.loginTests,
    ...homepage_test_1.homepageTests,
    ...profile_test_1.profileTests,
    ...sports_game_test_1.sportsGameTests,
    ...sidebar_test_1.sidebarTests,
    ...footer_test_1.footerTests,
];
class TestRunner extends events_1.EventEmitter {
    constructor() {
        super(...arguments);
        this.browser = null;
        this.context = null;
        this.creds = {
            username: ENV_USERNAME,
            password: ENV_PASSWORD,
        };
    }
    on(event, listener) {
        return super.on(event, listener);
    }
    emit(event, ...args) {
        return super.emit(event, ...args);
    }
    setCredentials(c) {
        this.creds = { username: c.username ?? '', password: c.password ?? '' };
    }
    getCredentials() {
        return { username: this.creds.username, hasPassword: !!this.creds.password };
    }
    async ensureBrowser() {
        if (!this.browser) {
            this.browser = await playwright_1.chromium.launch({
                headless: exports.HEADLESS,
                slowMo: exports.SLOW_MO,
            });
        }
        if (!this.context) {
            this.context = await this.browser.newContext({
                viewport: exports.VIEWPORT,
                userAgent: exports.USER_AGENT,
                locale: 'zh-TW',
                ignoreHTTPSErrors: true,
            });
        }
        return this.context;
    }
    async closeBrowser() {
        if (this.context) {
            await this.context.close().catch(() => undefined);
            this.context = null;
        }
        if (this.browser) {
            await this.browser.close().catch(() => undefined);
            this.browser = null;
        }
    }
    async runOne(testCase) {
        const logs = [];
        const log = (msg) => {
            const line = `[${new Date().toLocaleTimeString()}] ${msg}`;
            logs.push(line);
            this.emit('log', { testId: testCase.id, msg: line });
        };
        this.emit('status', { testId: testCase.id, status: 'running' });
        const start = Date.now();
        if (testCase.requiresLogin && (!this.creds.username || !this.creds.password)) {
            log('尚未設定測試帳號／密碼（請在工具上方填寫），此測試需登入，已跳過。');
            const result = {
                id: testCase.id,
                status: 'skipped',
                durationMs: Date.now() - start,
                logs,
            };
            this.emit('status', { testId: testCase.id, status: 'skipped' });
            this.emit('result', { testId: testCase.id, result });
            return result;
        }
        let page = null;
        try {
            const context = await this.ensureBrowser();
            page = await context.newPage();
            page.setDefaultTimeout(15000);
            page.setDefaultNavigationTimeout(30000);
            log(`開啟測試: ${testCase.category} / ${testCase.topic} → ${testCase.checkPoint}`);
            await testCase.run(page, {
                baseURL: exports.BASE_URL,
                log,
                username: this.creds.username,
                password: this.creds.password,
            });
            log('測試通過 ✅');
            const result = {
                id: testCase.id,
                status: 'passed',
                durationMs: Date.now() - start,
                logs,
            };
            this.emit('status', { testId: testCase.id, status: 'passed' });
            this.emit('result', { testId: testCase.id, result });
            return result;
        }
        catch (err) {
            // 主動 skip（後台條件不滿足等場景）
            if (err instanceof SkipTest) {
                log(`測試已跳過 ⏭ ：${err.message}`);
                const result = {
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
            const result = {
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
        finally {
            if (page) {
                await page.close().catch(() => undefined);
            }
        }
    }
    async runAll() {
        const results = [];
        for (const tc of exports.testCases) {
            const r = await this.runOne(tc);
            results.push(r);
        }
        this.emit('done');
        return results;
    }
}
exports.TestRunner = TestRunner;
// =====================================================================
// 共用輔助函式
// =====================================================================
/**
 * 開啟首頁並等待版面初始化完成；同時主動關閉所有彈窗（PAGCOR / 活動）。
 * 個別測試呼叫此函式後不必再次手動 dismissPopups，但「導航之後」仍應再呼叫一次
 * waitAndDismissPopups（彈窗會在每個新頁面重新出現）。
 */
async function gotoHome(page, ctx) {
    await page.goto(ctx.baseURL, { waitUntil: 'domcontentloaded' });
    await page
        .waitForSelector('header, #header_custom, [class*="banner"], [class*="Header"], [class*="floatTop"]', {
        timeout: 15000,
    })
        .catch(() => undefined);
    await page.waitForTimeout(800);
    await dismissPopups(page);
}
/**
 * 任何導航結束後呼叫：等版面穩定，並把可能出現的彈窗關掉。
 *   - 點擊登入按鈕跳到 /m/login 後 → 呼叫此函式
 *   - 點擊個人中心跳到 /m/user 後 → 呼叫此函式
 *   - 任何 click → wait → 進入新畫面 的場景
 */
async function waitAndDismissPopups(page, settleMs = 800) {
    await page.waitForTimeout(settleMs);
    await dismissPopups(page);
}
/**
 * 處理 PAGCOR 年齡 / 使用條款同意彈窗（"Please Read Our Terms of Use ..."）。
 * 行為：最多 poll 5 秒等 Agree 按鈕出現，點一次就回傳；點不到也不卡住。
 */
async function dismissAgeGate(page) {
    const agreeSelectors = [
        'button:text-is("Agree")',
        'button:has-text("Agree")',
        '.ant-btn:has-text("Agree")',
        '[role="button"]:has-text("Agree")',
        'button:has-text("Accept")',
        'button:has-text("同意")',
        'button:has-text("我同意")',
    ];
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
        for (const sel of agreeSelectors) {
            const btn = page.locator(sel).first();
            if (!(await btn.count().catch(() => 0)))
                continue;
            if (!(await btn.isVisible().catch(() => false)))
                continue;
            // 點擊兩層保險：normal → force
            const ok = await btn.click({ timeout: 1500 }).then(() => true, () => false);
            if (!ok) {
                await btn.click({ timeout: 1500, force: true }).catch(() => undefined);
            }
            await page.waitForTimeout(500);
            return;
        }
        await page.waitForTimeout(200);
    }
}
/**
 * 偵測「彈窗類」容器數量；用來判斷有沒有真的關掉一個。
 */
async function countOpenPopups(page) {
    return page
        .locator([
        '[role="dialog"]',
        '[class*="Modal"][class*="open" i]',
        '[class*="modal"][class*="open" i]',
        '[class*="popup" i]',
        '[class*="Popup"]',
        '[class*="dialog" i]',
    ].join(', '))
        .filter({ has: page.locator(':visible') })
        .count()
        .catch(() => 0);
}
/**
 * 排除「不可被誤點」的常見區塊（header / 側邊欄 / 底部導航 / footer），
 * 例如側邊欄的折疊按鈕圖片是 `icon_sidebar_close_new.png`，src 裡含 close
 * 但它不是彈窗關閉鈕，誤點會把側邊欄打開。
 */
async function isInsideForbiddenRegion(handle) {
    return handle
        .evaluate((el) => {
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
            if (el.closest(sel))
                return true;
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
async function dismissPopups(page) {
    // 1) PAGCOR 年齡 / 使用條款同意彈窗 — 一定要先處理，否則整個畫面被遮住
    await dismissAgeGate(page);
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
    let consecutiveMiss = 0;
    for (let round = 0; round < 8 && consecutiveMiss < 2; round += 1) {
        const before = await countOpenPopups(page);
        let clickedThisRound = false;
        outer: for (const containerSel of POPUP_CONTAINERS) {
            const containers = page.locator(containerSel);
            const cCount = await containers.count().catch(() => 0);
            for (let ci = 0; ci < cCount; ci += 1) {
                const container = containers.nth(ci);
                if (!(await container.isVisible().catch(() => false)))
                    continue;
                // 跳過 header / 側邊欄 / 底部導航
                if (await isInsideForbiddenRegion(container))
                    continue;
                for (const closeSel of CLOSE_IN_CONTAINER) {
                    const btn = container.locator(closeSel).first();
                    if (!(await btn.count().catch(() => 0)))
                        continue;
                    if (!(await btn.isVisible().catch(() => false)))
                        continue;
                    if (await isInsideForbiddenRegion(btn))
                        continue;
                    // 太大的元素通常不是關閉鈕（例如 modal 遮罩本體）
                    const box = await btn.boundingBox().catch(() => null);
                    if (box && (box.width > 200 || box.height > 200))
                        continue;
                    await btn.click({ timeout: 1200, force: true }).catch(() => undefined);
                    clickedThisRound = true;
                    await page.waitForTimeout(400);
                    break outer;
                }
            }
        }
        // 連兩輪都沒點到 → 用 Esc 試一次，再不行就放棄
        if (!clickedThisRound) {
            consecutiveMiss += 1;
            await page.keyboard.press('Escape').catch(() => undefined);
            await page.waitForTimeout(300);
            continue;
        }
        consecutiveMiss = 0;
        const after = await countOpenPopups(page);
        if (after === 0 && before === 0)
            break;
    }
}
/** 嘗試多個 locator，回傳第一個 visible 的；都找不到回傳 null */
async function firstVisible(page, selectors, timeoutMs = 8000) {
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
async function expectVisible(page, selectors, description, timeoutMs = 8000) {
    const found = await firstVisible(page, selectors, timeoutMs);
    if (!found) {
        throw new Error(`找不到「${description}」（試過 ${selectors.length} 種選擇器都沒有 visible 元素）`);
    }
}
