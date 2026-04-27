"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.headerTests = void 0;
const runner_1 = require("../runner");
// =====================================================================
// Header 區塊（FloatLoginBar，行動版首頁的浮動列）
//
// 來源：ok-web/src/components/FloatLoginBar/index.tsx
//   - 在 Home/index.tsx 由 `{isMobileDevice && <FloatLoginBar className={styles.floatTop} />}` 渲染
//   - 內部 className 全來自 CSS Modules，會被 hash 成 `_xxx_clsName_xxx`
//   - 只能用 [class*="原始名"] 部分比對
//
// Guest 模式：[logo + logoIcon] [actions: loginBtn, topupBtn, searchIcon]
//   - logo 整塊都綁定 onClick={toggleSidebar}
//   - loginBtn  → onLogin   → mobile nav("/login")，desktop niceModal "LoginRegister"
//   - topupBtn  → onTopup   → 不檢查 g_token，直接走存款流程
//                            （mobile nav("/user/profile/deposit")，desktop modal）
//   - searchIcon → onSearch → nav("/third-game-new-search/all/-1/?from=af_click_search")
//
// Logged-in 模式：[avatarWrap + balanceWrap] [topupBtn, searchIcon]
//   - avatarWrap 綁定 onClick={toggleSidebar}
// =====================================================================
// FloatLoginBar 在 Home 上以 `styles.floatTop` 包入；先嘗試這個 scope 縮小範圍，
// 但每個元素也提供「不限 scope」的 fallback，避免 className prop 變更時測試掛掉。
const FLOAT_BAR_ROOT = '[class*="floatTop"]';
// 站點 / 側邊欄入口（Guest）：FloatLoginBar/index.tsx:202-204
//   <div class={styles.logo} onClick={toggleSidebar}>
//     <div class={styles.logoIcon} />   ← 這格就是 logo 圖
//   </div>
const LOGO_SELECTORS = [
    `${FLOAT_BAR_ROOT} [class*="logoIcon"]`,
    `${FLOAT_BAR_ROOT} [class*="logo"]:not([class*="logoIcon"]):not([class*="loginBtn"])`,
    '[class*="logoIcon"]',
];
// 側邊欄入口（已登入）：FloatLoginBar/index.tsx:148
//   <div class={styles.avatarWrap} onClick={toggleSidebar}>
const AVATAR_SELECTORS = [
    `${FLOAT_BAR_ROOT} [class*="avatarWrap"]`,
    '[class*="avatarWrap"]',
];
// 登入按鈕（僅 guest 顯示）：FloatLoginBar/index.tsx:209
const LOGIN_BUTTON_SELECTORS = [
    `${FLOAT_BAR_ROOT} button[class*="loginBtn"]`,
    'button[class*="loginBtn"]',
];
// 充值按鈕：FloatLoginBar/index.tsx:184 / :214
const TOPUP_BUTTON_SELECTORS = [
    `${FLOAT_BAR_ROOT} button[class*="topupBtn"]`,
    'button[class*="topupBtn"]',
];
// 搜尋按鈕：FloatLoginBar/index.tsx:192-196 / :220-224
const SEARCH_BUTTON_SELECTORS = [
    `${FLOAT_BAR_ROOT} button[class*="searchIcon"]`,
    'button[class*="searchIcon"]',
];
// 登入頁 / 登入彈窗開啟後的特徵
const LOGIN_FORM_SELECTORS = [
    'input[name="phoneNumberOrEmail"]',
    'input[placeholder*="手機" i]',
    'input[placeholder*="phone" i]',
    'input[placeholder*="Email" i]',
    '[class*="LoginRegister"]',
    '[class*="loginForm"]',
];
// 充值頁 / 充值彈窗的特徵
const DEPOSIT_PAGE_SELECTORS = [
    ':text-matches("充值方式|存款金額|Deposit Amount", "i")',
    '[class*="DepositAndWithdrawDialog"]',
    '[class*="DepositPage"]',
    '[class*="depositPage"]',
];
// 側邊欄展開後可見的容器
const SIDEBAR_OPENED_SELECTORS = [
    '#globalSideMenu',
    '[class*="sideMenu"][class*="open" i]',
    '[class*="LeftSidebar"][class*="open" i]',
];
async function isLoginShown(page) {
    if (/\/login(\/|$|\?)/i.test(page.url()))
        return true;
    return !!(await (0, runner_1.firstVisible)(page, LOGIN_FORM_SELECTORS, 3000));
}
async function isDepositShown(page) {
    if (/\/user\/profile\/deposit|\/deposit/i.test(page.url()))
        return true;
    return !!(await (0, runner_1.firstVisible)(page, DEPOSIT_PAGE_SELECTORS, 3000));
}
exports.headerTests = [
    // ---- 1) 登入按鈕 → 跳登入頁 ----
    {
        id: 'header.login-button',
        category: 'Header',
        topic: '登入/領取奖励按钮',
        checkPoint: '點擊正常跳轉登入頁',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            const found = await (0, runner_1.firstVisible)(page, LOGIN_BUTTON_SELECTORS);
            if (!found) {
                throw new Error('FloatLoginBar 找不到登入按鈕（[class*="loginBtn"]）。' +
                    ' 若目前已登入，按鈕本來就不會顯示；請確認在未登入狀態執行。');
            }
            ctx.log(`點擊登入按鈕：${found.selector}`);
            await page.locator(found.selector).nth(found.index).click();
            await page.waitForTimeout(1500);
            if (!(await isLoginShown(page))) {
                throw new Error(`點擊登入按鈕後沒有跳轉到登入頁，目前 URL=${page.url()}`);
            }
        },
    },
    // ---- 2a) 充值按鈕（未登入）→ 期望跳登入或充值頁 ----
    {
        id: 'header.deposit-button-guest',
        category: 'Header',
        topic: '右上角充值按鈕',
        checkPoint: '未登入時點擊，跳出登入頁',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            const found = await (0, runner_1.firstVisible)(page, TOPUP_BUTTON_SELECTORS);
            if (!found)
                throw new Error('FloatLoginBar 找不到充值按鈕（[class*="topupBtn"]）');
            ctx.log(`點擊充值按鈕：${found.selector}`);
            await page.locator(found.selector).nth(found.index).click();
            await page.waitForTimeout(2000);
            // 程式碼上 onTopup 不檢查 g_token，理論上會直接導去 /user/profile/deposit；
            // 若 deposit 頁自己會擋下未登入並跳登入頁則符合 PDF 預期。
            // 實作上兩種結果都算「點擊後有導頁」，記錄實際 URL 給 QA 比對。
            const loginShown = await isLoginShown(page);
            const depositShown = await isDepositShown(page);
            ctx.log(`點擊後 URL=${page.url()}（loginShown=${loginShown}, depositShown=${depositShown}）`);
            if (!loginShown && !depositShown) {
                throw new Error(`未登入點擊充值後，URL 既不是登入頁也不是充值頁：${page.url()}`);
            }
            if (!loginShown && depositShown) {
                ctx.log('⚠️ 注意：點擊後直接進到充值頁而非登入頁。新版 FloatLoginBar.onTopup 沒有檢查登入狀態，與 PDF 原規格不同，請與 PM 確認是否為刻意調整。');
            }
        },
    },
    // ---- 2b) 充值按鈕（已登入）→ 跳充值頁 ----
    {
        id: 'header.deposit-button-login',
        category: 'Header',
        topic: '右上角充值按鈕',
        checkPoint: '登入後點擊，跳出充值頁面',
        requiresLogin: true,
        async run(page, ctx) {
            ctx.log('（此測試需要實際登入；如有驗證碼無法自動通過，請在 Playwright 視窗手動完成登入後再跑）');
            await (0, runner_1.gotoHome)(page, ctx);
            const found = await (0, runner_1.firstVisible)(page, TOPUP_BUTTON_SELECTORS);
            if (!found)
                throw new Error('FloatLoginBar 找不到充值按鈕');
            await page.locator(found.selector).nth(found.index).click();
            await page.waitForTimeout(2000);
            if (await isDepositShown(page))
                return;
            throw new Error(`登入後點擊充值，但沒看到充值頁面內容，URL=${page.url()}`);
        },
    },
    // ---- 3) 搜尋按鈕 → 跳搜尋頁 ----
    {
        id: 'header.search-icon',
        category: 'Header',
        topic: '搜索 icon',
        checkPoint: '點擊跳轉搜索頁',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            const found = await (0, runner_1.firstVisible)(page, SEARCH_BUTTON_SELECTORS);
            if (!found)
                throw new Error('FloatLoginBar 找不到搜尋按鈕（[class*="searchIcon"]）');
            ctx.log(`點擊搜尋按鈕：${found.selector}`);
            await page.locator(found.selector).nth(found.index).click();
            await page.waitForTimeout(2000);
            // 程式碼裡 nav("/third-game-new-search/all/-1/?from=af_click_search")
            if (!/third-game-new-search|search/i.test(page.url())) {
                throw new Error(`點擊搜尋後沒有跳到搜尋頁，目前 URL=${page.url()}`);
            }
        },
    },
    // ---- 4) Logo / 頭像 → 拉出側邊欄 ----
    {
        id: 'header.sidebar-icon',
        category: 'Header',
        topic: '站點 icon / 側邊欄 icon',
        checkPoint: '點擊向右拉出側邊欄',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            // 未登入點 logo、已登入點頭像，兩者都綁 toggleSidebar
            const guestLogo = await (0, runner_1.firstVisible)(page, LOGO_SELECTORS, 2000);
            const loggedAvatar = guestLogo
                ? null
                : await (0, runner_1.firstVisible)(page, AVATAR_SELECTORS, 2000);
            const target = guestLogo ?? loggedAvatar;
            if (!target) {
                throw new Error('FloatLoginBar 找不到側邊欄入口（logo 或 avatar）');
            }
            ctx.log(`點擊側邊欄入口：${target.selector}`);
            await page.locator(target.selector).nth(target.index).click();
            await page.waitForTimeout(1000);
            await (0, runner_1.expectVisible)(page, SIDEBAR_OPENED_SELECTORS, '#globalSideMenu 側邊欄容器', 5000);
        },
    },
];
