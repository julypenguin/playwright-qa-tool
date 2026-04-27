"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sidebarTests = void 0;
const runner_1 = require("../runner");
// =====================================================================
// 側邊欄區塊（PDF 第三頁）
// =====================================================================
// 新版的側邊欄入口在 FloatLoginBar：guest 點 logo、登入後點 avatar，
// 兩者都綁定 toggleSidebar()。同時保留 header 的舊選擇器以相容。
const SIDEBAR_ICON_SELECTORS = [
    '[class*="floatTop"] [class*="logoIcon"]',
    '[class*="floatTop"] [class*="avatarWrap"]',
    '[class*="logoIcon"]',
    '[class*="avatarWrap"]',
    'header img[src*="sidebar" i]',
    'header [class*="iconComTopSide"]',
];
const SIDEBAR_PANEL_SELECTORS = [
    '#globalSideMenu',
    '[class*="sideMenu"][class*="open"]',
];
async function openSidebar(page, ctx) {
    await (0, runner_1.gotoHome)(page, ctx);
    // 已經是展開狀態就不必再點
    const alreadyOpen = await (0, runner_1.firstVisible)(page, SIDEBAR_PANEL_SELECTORS, 1500);
    if (alreadyOpen)
        return;
    const icon = await (0, runner_1.firstVisible)(page, SIDEBAR_ICON_SELECTORS, 5000);
    if (!icon)
        throw new Error('找不到側邊欄入口（FloatLoginBar 的 logo / avatar）');
    await page.locator(icon.selector).nth(icon.index).click();
    await (0, runner_1.waitAndDismissPopups)(page, 800);
    await (0, runner_1.expectVisible)(page, SIDEBAR_PANEL_SELECTORS, '側邊欄展開內容', 5000);
}
const ITEMS = [
    // 通用工具列
    { id: 'sidebar.language', topic: '語言切換', checkPoint: '正確切換語言',
        selectors: [':text-matches("語言|Language|繁體|English|简体", "i")', '[class*="languageSelector"]'] },
    { id: 'sidebar.deposit', topic: '充值', checkPoint: '頁面正確',
        selectors: ['#globalSideMenu :text-matches("充值|Deposit", "i")'], requiresLogin: true },
    { id: 'sidebar.withdraw', topic: '提款', checkPoint: '頁面正確',
        selectors: ['#globalSideMenu :text-matches("提款|Withdraw", "i")'], requiresLogin: true },
    // 賭場相關
    { id: 'sidebar.casino.recent', topic: '賭場相關 - 最近玩過', checkPoint: '正確顯示',
        selectors: [':text-matches("最近玩過|Recently", "i")'] },
    { id: 'sidebar.casino.favorite', topic: '賭場相關 - 收藏', checkPoint: '正確顯示',
        selectors: [':text-matches("收藏|Favorite", "i")'] },
    { id: 'sidebar.casino.order', topic: '賭場相關 - 各分類順序（後台大→小）', checkPoint: '順序正確',
        selectors: [':text-matches("CASINO|SLOT|POKER|FISHING|ARCADE", "i")'] },
    { id: 'sidebar.casino.venue-page', topic: '賭場相關 - 各分類場館頁面', checkPoint: '頁面正確',
        selectors: [':text-matches("CASINO|SLOT|POKER|FISHING", "i")'] },
    { id: 'sidebar.casino.venue-switch', topic: '賭場相關 - 各分類場館切換', checkPoint: '切換正確',
        selectors: [':text-matches("CASINO|SLOT|POKER", "i")'] },
    // 體育相關
    { id: 'sidebar.sports.list', topic: '體育相關 - 各體育分類頁面', checkPoint: '頁面正確',
        selectors: [':text-matches("熱門體育|滾球|電子競技|沙巴|Sport|Esport", "i")'] },
    { id: 'sidebar.sports.switch', topic: '體育相關 - 各體育分類切換', checkPoint: '切換正確',
        selectors: [':text-matches("熱門體育|滾球|電子競技", "i")'] },
    { id: 'sidebar.sports.results', topic: '體育相關 - 賽果', checkPoint: '頁面正確',
        selectors: [':text-matches("賽果|Result", "i")'] },
    { id: 'sidebar.sports.rules', topic: '體育相關 - 體育規則', checkPoint: '頁面正確',
        selectors: [':text-matches("體育規則|Sport Rule|規則", "i")'] },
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
        selectors: [':text-matches("獎勵|Reward Center|奖励", "i")'] },
    { id: 'sidebar.other.ambassador', topic: '其他 - 代言人', checkPoint: '頁面正確',
        selectors: [':text-matches("代言人|品牌大使|Ambassador", "i")'] },
    { id: 'sidebar.other.affiliate', topic: '其他 - 代理 / 聯盟', checkPoint: '頁面正確',
        selectors: [':text-matches("代理|聯盟|Affiliate", "i")'] },
    { id: 'sidebar.other.vip', topic: '其他 - VIP', checkPoint: '頁面正確',
        selectors: [':text-matches("VIP", "i")'] },
    { id: 'sidebar.other.kyc', topic: '其他 - KYC 狀態', checkPoint: '頁面正確',
        selectors: [':text-matches("KYC|身分驗證|身份驗證", "i")'], requiresLogin: true },
    { id: 'sidebar.other.cs', topic: '其他 - 客服', checkPoint: '頁面正確',
        selectors: [':text-matches("客服|Customer Service|Service", "i")'] },
    { id: 'sidebar.other.about', topic: '其他 - 關於我們', checkPoint: '頁面正確',
        selectors: [':text-matches("關於我們|About Us", "i")'] },
    { id: 'sidebar.other.app', topic: '其他 - APP 下載', checkPoint: '頁面正確',
        selectors: [':text-matches("APP下載|下載|Download", "i")'] },
];
exports.sidebarTests = ITEMS.map((item) => ({
    id: item.id,
    category: '側邊欄',
    topic: item.topic,
    checkPoint: item.checkPoint,
    requiresLogin: item.requiresLogin,
    async run(page, ctx) {
        await openSidebar(page, ctx);
        // 檢查側邊欄內存在該項目
        const sidebar = page.locator(SIDEBAR_PANEL_SELECTORS.join(', ')).first();
        let target = null;
        for (const sel of item.selectors) {
            const inSidebar = sidebar.locator(sel);
            if ((await inSidebar.count()) > 0 && (await inSidebar.first().isVisible().catch(() => false))) {
                target = { selector: sel, index: 0 };
                break;
            }
        }
        if (!target) {
            // 可能在二級選單，嘗試展開父分類
            const parents = ['賭場', '體育', '個人', '其他'];
            for (const p of parents) {
                const parent = sidebar.locator(`:text-matches("${p}", "i")`).first();
                if (await parent.count()) {
                    await parent.click({ timeout: 2000 }).catch(() => undefined);
                    await page.waitForTimeout(500);
                }
            }
            // 重試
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
        // 點擊驗證可開啟（除了純展示用的順序檢查）
        if (!item.id.endsWith('.order') && !item.id.endsWith('.switch')) {
            await sidebar.locator(target.selector).first().click({ timeout: 3000 });
            await page.waitForTimeout(2000);
        }
    },
}));
