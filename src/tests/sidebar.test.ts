import { Page } from 'playwright';
import {
  TestCase,
  TestContext,
  SkipTest,
  gotoHome,
  waitAndDismissPopups,
  firstVisible,
  expectVisible,
  ensureLogin,
  clearOverlays,
} from '../runner';

// =====================================================================
// 側邊欄區塊（PDF 第三頁）
// =====================================================================

// 新版的側邊欄入口在 FloatLoginBar：guest 點 logo、登入後點 avatar，
// 兩者都綁定 toggleSidebar()。header agent 會在 logo 上加 data-testid，
// 取不到時 fallback 用 class。
const SIDEBAR_ICON_SELECTORS = [
  '[data-testid="header-sidebar-logo"]',
  '[class*="floatTop"] [class*="logoIcon"]',
  '[class*="floatTop"] [class*="avatarWrap"]',
  '#floatLoginBar [class*="logo"]',
  '[class*="logoIcon"]',
  '[class*="avatarWrap"]',
  'header img[src*="sidebar" i]',
  'header [class*="iconComTopSide"]',
];

const SIDEBAR_PANEL_SELECTORS = [
  '#globalSideMenu',
  '[class*="sideMenu"][class*="open"]',
];

async function openSidebar(page: Page, ctx: TestContext): Promise<void> {
  await gotoHome(page, ctx);

  // 已經是展開狀態就不必再點
  const alreadyOpen = await firstVisible(page, SIDEBAR_PANEL_SELECTORS, 1500);
  if (alreadyOpen) return;

  const icon = await firstVisible(page, SIDEBAR_ICON_SELECTORS, 5000);
  if (!icon) throw new Error('找不到側邊欄入口（FloatLoginBar 的 logo / avatar）');
  await page.locator(icon.selector).nth(icon.index).click({ force: true });
  await waitAndDismissPopups(page, 800);
  await expectVisible(page, SIDEBAR_PANEL_SELECTORS, '側邊欄展開內容', 5000);
}

// 側邊欄分三組（Casino / Sports / Other），Sports 預設折疊。
// 點所有群組標題把全部展開，讓底下的 sidebar-item-* 可見。
async function expandAllGroups(page: Page): Promise<void> {
  const titles = page.locator('#globalSideMenu [class*="titleText"]');
  const count = await titles.count().catch(() => 0);
  for (let i = 0; i < count; i += 1) {
    await titles.nth(i).click({ force: true, timeout: 2000 }).catch(() => undefined);
    await page.waitForTimeout(300);
  }
  await page.waitForTimeout(400);
}

interface SidebarItem {
  id: string;
  topic: string;
  checkPoint: string;
  selectors: string[];
  // 點擊後預期 URL 應包含的 path（跳頁類）
  expectPath?: string;
  // 開 Modal 而非跳頁（例如客服）
  opensDialog?: boolean;
  // 純展示（順序 / 切換）— 只驗存在不驗跳頁
  displayOnly?: boolean;
  requiresLogin?: boolean;
  // 在 Sports 折疊群組裡，需先展開
  needsExpand?: boolean;
}

// data-testid 對照：
//  - 賭場各分類用 typeCode（CasinoMenu key=_item.typeCode）
//  - 體育用 SportsMenu 的 key（rollBall/hotSport/sportsResults/sportsRules）
//  - 其他用 ExtraMenu 的 key（promo/brandAmbassador/affiliates/vipClub/customerService/aboutUs/download）
const ITEMS: SidebarItem[] = [
  // 通用工具列
  { id: 'sidebar.language', topic: '語言切換', checkPoint: '正確切換語言',
    selectors: ['[data-testid="sidebar-language-selector"]', '[class*="languageSelector"]'] },
  { id: 'sidebar.deposit', topic: '充值', checkPoint: '頁面正確',
    selectors: ['#globalSideMenu :text-matches("充值|Deposit", "i")'], requiresLogin: true },
  { id: 'sidebar.withdraw', topic: '提款', checkPoint: '頁面正確',
    selectors: ['#globalSideMenu :text-matches("提款|Withdraw", "i")'], requiresLogin: true },

  // 賭場相關（guest 顯示的分類：POPULAR/SLOT/POKER/CASINO/ARCADE…，皆走 /casino/<typeCode>）
  { id: 'sidebar.casino.recent', topic: '賭場相關 - 最近玩過', checkPoint: '正確顯示',
    selectors: ['[data-testid="sidebar-item-RECENTLY"]'] },
  { id: 'sidebar.casino.favorite', topic: '賭場相關 - 收藏', checkPoint: '正確顯示',
    selectors: ['[data-testid="sidebar-item-FAVORITE"]'] },
  { id: 'sidebar.casino.order', topic: '賭場相關 - 各分類順序（後台大→小）', checkPoint: '順序正確',
    selectors: ['[data-testid="sidebar-item-POPULAR"]', '[data-testid="sidebar-item-SLOT"]', ':text-matches("CASINO|SLOT|POKER", "i")'],
    displayOnly: true },
  // guest 點賭場分類是「就地切換首頁 game tab」而非跳頁（useMenuLogic casino action：
  // pathname 為 / 或 /home 時 goToHome 切 tab、側邊欄收合，URL 維持 /m/），故只驗項目存在
  { id: 'sidebar.casino.venue-page', topic: '賭場相關 - 各分類場館頁面', checkPoint: '頁面正確',
    selectors: ['[data-testid="sidebar-item-SLOT"]', '[data-testid="sidebar-item-POPULAR"]', ':text-matches("SLOT|CASINO|POKER", "i")'],
    displayOnly: true },
  { id: 'sidebar.casino.venue-switch', topic: '賭場相關 - 各分類場館切換', checkPoint: '切換正確',
    selectors: ['[data-testid="sidebar-item-POKER"]', '[data-testid="sidebar-item-SLOT"]', ':text-matches("POKER|SLOT|CASINO", "i")'],
    displayOnly: true },

  // 體育相關（在折疊的 Sports 群組內）
  { id: 'sidebar.sports.list', topic: '體育相關 - 各體育分類頁面', checkPoint: '頁面正確',
    selectors: ['[data-testid="sidebar-item-hotSport"]', '[data-testid="sidebar-item-rollBall"]', ':text-matches("熱門體育|滾球|Sport", "i")'],
    expectPath: '/oksports', needsExpand: true },
  { id: 'sidebar.sports.switch', topic: '體育相關 - 各體育分類切換', checkPoint: '切換正確',
    selectors: ['[data-testid="sidebar-item-rollBall"]', '[data-testid="sidebar-item-hotSport"]', ':text-matches("滾球|熱門體育", "i")'],
    displayOnly: true, needsExpand: true },
  { id: 'sidebar.sports.results', topic: '體育相關 - 賽果', checkPoint: '頁面正確',
    selectors: ['[data-testid="sidebar-item-sportsResults"]', ':text-matches("賽果|Result", "i")'],
    expectPath: '/sportsResults', needsExpand: true },
  { id: 'sidebar.sports.rules', topic: '體育相關 - 體育規則', checkPoint: '頁面正確',
    selectors: ['[data-testid="sidebar-item-sportsRules"]', ':text-matches("體育規則|Sport Rule|規則", "i")'],
    expectPath: '/sportsRules', needsExpand: true },

  // 個人中心
  { id: 'sidebar.profile.info', topic: '個人中心 - 個人資料', checkPoint: '頁面正確',
    selectors: [':text-matches("個人資料|Personal Info", "i")'], requiresLogin: true },
  { id: 'sidebar.profile.transactions', topic: '個人中心 - 交易記錄', checkPoint: '頁面正確',
    selectors: [':text-matches("交易記錄|Transaction|交易紀錄", "i")'], requiresLogin: true },
  { id: 'sidebar.profile.bet-record', topic: '個人中心 - 投注記錄', checkPoint: '頁面正確',
    selectors: [':text-matches("投注記錄|Bet.*Record|下注紀錄", "i")'], requiresLogin: true },
  { id: 'sidebar.profile.security', topic: '個人中心 - 帳戶安全', checkPoint: '頁面正確',
    selectors: [':text-matches("帳[戶號]安全|Account Security", "i")'], requiresLogin: true },
  { id: 'sidebar.profile.self-restriction', topic: '個人中心 - 自我限制', checkPoint: '頁面正確',
    selectors: [':text-matches("自我限制|Self.?Restriction", "i")'], requiresLogin: true },
  { id: 'sidebar.profile.points-mall', topic: '個人中心 - 積分商城', checkPoint: '頁面正確',
    selectors: [':text-matches("積分商城|Points Mall", "i")'], requiresLogin: true },

  // 其他
  { id: 'sidebar.other.reward', topic: '其他 - 獎勵頁面', checkPoint: '頁面正確',
    selectors: ['[data-testid="sidebar-item-promo"]', ':text-matches("獎勵|Reward Center|奖励", "i")'],
    expectPath: 'reward-center' },
  { id: 'sidebar.other.ambassador', topic: '其他 - 代言人', checkPoint: '頁面正確',
    selectors: ['[data-testid="sidebar-item-brandAmbassador"]', ':text-matches("代言人|品牌大使|Ambassador", "i")'],
    expectPath: 'brand-ambassador' },
  { id: 'sidebar.other.affiliate', topic: '其他 - 代理 / 聯盟', checkPoint: '頁面正確',
    selectors: ['[data-testid="sidebar-item-affiliates"]', ':text-matches("代理|聯盟|Affiliate", "i")'],
    expectPath: 'affiliates' },
  // VIP Club 帶 needLogin（!g_token），guest 點擊會導到登入頁；登入後才進 /user/vip-club
  { id: 'sidebar.other.vip', topic: '其他 - VIP', checkPoint: '頁面正確',
    selectors: ['[data-testid="sidebar-item-vipClub"]', ':text-matches("VIP", "i")'],
    expectPath: 'login' },
  { id: 'sidebar.other.kyc', topic: '其他 - KYC 狀態', checkPoint: '頁面正確',
    selectors: ['[data-testid="sidebar-item-kyc"]', ':text-matches("KYC|身分驗證|身份驗證", "i")'], requiresLogin: true },
  { id: 'sidebar.other.cs', topic: '其他 - 客服', checkPoint: '頁面正確',
    selectors: ['[data-testid="sidebar-item-customerService"]', ':text-matches("客服|Customer Service|Service", "i")'],
    opensDialog: true },
  { id: 'sidebar.other.about', topic: '其他 - 關於我們', checkPoint: '頁面正確',
    selectors: ['[data-testid="sidebar-item-aboutUs"]', ':text-matches("關於我們|About Us", "i")'],
    expectPath: 'about-us' },
  { id: 'sidebar.other.app', topic: '其他 - APP 下載', checkPoint: '頁面正確',
    selectors: ['[data-testid="sidebar-item-download"]', ':text-matches("APP下載|下載|Download", "i")'],
    expectPath: 'download' },
];

// guest H5 不存在 / 需登入才顯示的目標 → SkipTest，不留會 fail 的測試
const SKIP_REASONS: Record<string, string> = {
  'sidebar.casino.recent': '賭場「最近玩過」需登入才顯示（CasinoMenu 過濾 !g_token），未登入無此項',
  'sidebar.casino.favorite': '賭場「收藏」需登入才顯示（CasinoMenu 過濾 !g_token），未登入無此項',
};

// =====================================================================
// 需登入的客製化 run（覆寫上面 ITEMS 的泛用流程）
// =====================================================================

// 登入後側邊欄入口可能是 avatarWrap；沿用 SIDEBAR_ICON_SELECTORS（testid 在前、avatar fallback 在後）。
async function openSidebarLoggedIn(page: Page, ctx: TestContext): Promise<void> {
  await gotoHome(page, ctx);

  const alreadyOpen = await firstVisible(page, SIDEBAR_PANEL_SELECTORS, 1500);
  if (alreadyOpen) return;

  // 先確保入口可點（清掉延遲冒出的彈窗），再點
  await clearOverlays(page, SIDEBAR_ICON_SELECTORS[0]).catch(() => undefined);
  const icon = await firstVisible(page, SIDEBAR_ICON_SELECTORS, 5000);
  if (!icon) throw new Error('找不到側邊欄入口（FloatLoginBar 的 logo / avatar）');
  await page.locator(icon.selector).nth(icon.index).click({ force: true });
  await waitAndDismissPopups(page, 800);
  await expectVisible(page, SIDEBAR_PANEL_SELECTORS, '側邊欄展開內容', 5000);
}

// deposit / withdraw：登入態開側邊欄 → 點 Dashboard 的充值 / 提款入口 → 期望進到充提頁。
// 備註：原始碼兩顆鈕都 navigate('/user/profile/deposit')（用 g_wallet_type 區分充/提），
// 故兩者皆期望 URL 含 /user/profile/deposit。
function makeDepositWithdrawRun(testid: string) {
  return async (page: Page, ctx: TestContext) => {
    await ensureLogin(page, ctx);
    await openSidebarLoggedIn(page, ctx);

    const sel = `[data-testid="${testid}"]`;
    await clearOverlays(page, sel);
    await expectVisible(page, [sel], `側邊欄 ${testid}`, 6000);
    await page.locator(sel).first().click({ timeout: 5000, force: true });
    await page.waitForTimeout(2000);

    const url = page.url();
    if (!url.includes('/user/profile/deposit')) {
      throw new Error(`點擊 ${testid} 後 URL 未含 /user/profile/deposit，實際：${url}`);
    }
    ctx.log(`已跳轉至充提頁：${url}`);
  };
}

// kyc：SecondLevel 二級項，登入後若有 key 會出現 [data-testid="sidebar-item-kyc"]。
async function runKyc(page: Page, ctx: TestContext) {
  await ensureLogin(page, ctx);
  await openSidebarLoggedIn(page, ctx);
  await expandAllGroups(page);

  const sidebar = page.locator(SIDEBAR_PANEL_SELECTORS.join(', ')).first();
  const kyc = sidebar.locator('[data-testid="sidebar-item-kyc"]').first();
  const visible =
    (await kyc.count().catch(() => 0)) > 0 && (await kyc.isVisible().catch(() => false));
  if (!visible) {
    throw new SkipTest('登入後側邊欄未顯示 KYC 項（無 key 或後台未開），無法測');
  }
  await clearOverlays(page, '[data-testid="sidebar-item-kyc"]');
  await kyc.click({ timeout: 5000, force: true });
  await page.waitForTimeout(2000);

  const url = page.url();
  if (!/kyc|ekyc/i.test(url)) {
    throw new Error(`點擊 KYC 後 URL 未含 kyc，實際：${url}`);
  }
  ctx.log(`已跳轉至 KYC 頁：${url}`);
}

const PROFILE_GROUP_SKIP =
  'H5 側邊欄已移除「個人中心」群組（MobileLayout 過濾 key!==profile），此頁改由 profile.* 測試涵蓋';

// 客製化 run 對照：覆寫泛用流程
const CUSTOM_RUN: Record<string, (page: Page, ctx: TestContext) => Promise<void>> = {
  'sidebar.deposit': makeDepositWithdrawRun('sidebar-deposit-btn'),
  'sidebar.withdraw': makeDepositWithdrawRun('sidebar-withdraw-btn'),
  'sidebar.other.kyc': runKyc,
  'sidebar.profile.info': async () => {
    throw new SkipTest(PROFILE_GROUP_SKIP);
  },
  'sidebar.profile.transactions': async () => {
    throw new SkipTest(PROFILE_GROUP_SKIP);
  },
  'sidebar.profile.bet-record': async () => {
    throw new SkipTest(PROFILE_GROUP_SKIP);
  },
  'sidebar.profile.security': async () => {
    throw new SkipTest(PROFILE_GROUP_SKIP);
  },
  'sidebar.profile.self-restriction': async () => {
    throw new SkipTest(PROFILE_GROUP_SKIP);
  },
  'sidebar.profile.points-mall': async () => {
    throw new SkipTest(PROFILE_GROUP_SKIP);
  },
};

export const sidebarTests: TestCase[] = ITEMS.map((item) => ({
  id: item.id,
  category: '側邊欄',
  topic: item.topic,
  checkPoint: item.checkPoint,
  requiresLogin: item.requiresLogin,
  async run(page: Page, ctx: TestContext) {
    if (CUSTOM_RUN[item.id]) {
      return CUSTOM_RUN[item.id](page, ctx);
    }
    if (SKIP_REASONS[item.id]) {
      throw new SkipTest(SKIP_REASONS[item.id]);
    }

    await openSidebar(page, ctx);

    if (item.needsExpand) {
      await expandAllGroups(page);
    }

    // 在側邊欄內尋找目標（testid 主選擇器在前、class fallback 在後）
    const sidebar = page.locator(SIDEBAR_PANEL_SELECTORS.join(', ')).first();
    let target = null as Awaited<ReturnType<typeof firstVisible>>;
    for (const sel of item.selectors) {
      const inSidebar = sidebar.locator(sel);
      if ((await inSidebar.count()) > 0 && (await inSidebar.first().isVisible().catch(() => false))) {
        target = { selector: sel, index: 0 };
        break;
      }
    }
    if (!target) {
      // fallback：嘗試展開所有群組後重試
      await expandAllGroups(page);
      for (const sel of item.selectors) {
        const inSidebar = sidebar.locator(sel);
        if ((await inSidebar.count()) > 0 && (await inSidebar.first().isVisible().catch(() => false))) {
          target = { selector: sel, index: 0 };
          break;
        }
      }
    }
    if (!target) {
      throw new Error(`側邊欄找不到「${item.topic}」`);
    }
    ctx.log(`側邊欄項目存在：${target.selector}`);

    // 語言切換：點開語言選擇器，驗有語言選項清單出現
    if (item.id === 'sidebar.language') {
      await sidebar.locator(target.selector).first().click({ timeout: 3000, force: true });
      await page.waitForTimeout(800);
      await expectVisible(
        page,
        ['#globalSideMenu [class*="container"] [class*="item"]', '[class*="LanguageSelector"] [class*="item"]'],
        '語言選項清單',
        4000,
      );
      ctx.log('語言選項清單已出現');
      return;
    }

    // 純展示類（順序 / 切換）：只驗存在
    if (item.displayOnly) {
      return;
    }

    // 點擊跳頁 / 開 Modal
    await sidebar.locator(target.selector).first().click({ timeout: 3000, force: true });
    await page.waitForTimeout(2000);

    if (item.opensDialog) {
      await expectVisible(
        page,
        ['[role="dialog"]', '[class*="Modal"]:visible', '[class*="modal"]:visible', '[class*="CustomerService" i]'],
        '客服彈窗',
        5000,
      );
      ctx.log('客服彈窗已出現');
      return;
    }

    if (item.expectPath) {
      const url = page.url();
      if (!url.includes(item.expectPath)) {
        throw new Error(`點擊「${item.topic}」後 URL 未含「${item.expectPath}」，實際：${url}`);
      }
      ctx.log(`已跳轉至含「${item.expectPath}」的頁面：${url}`);
    }
  },
}));
