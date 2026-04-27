"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loginTests = void 0;
const runner_1 = require("../runner");
// =====================================================================
// 登入 / 註冊 區塊
//
// ⚠️ 重要前提（依目前的程式碼）：
//   - 進入登入頁的入口 = FloatLoginBar 的「登入」按鈕（行動版首頁浮動列）
//     → ok-web/src/components/FloatLoginBar/index.tsx:209
//       <button type="button" class={styles.loginBtn} onClick={onLogin}>
//
//   - /m/login 路由打開的 LoginRegister 組件，內部主要表單是 PhoneLoginRegister，
//     登入 與 註冊「共用同一個表單」（後端依手機號碼是否存在自動判斷）：
//       手機輸入：input[name="phoneNumberOrEmail"]
//       驗證碼：  input[name="securityCode"]
//       發送驗證碼：button [class*="countdownBtn"]
//       提交：    button [class*="submitBtn"]（htmlType="submit"）
//
//   因此 PDF 中「註冊」幾項測試其實點的也是同一顆「登入」按鈕、操作同一個表單。
//   本檔案的「註冊」測試僅在預期上有差異（驗證碼類別 / 三方按鈕等），
//   不再有 switchToRegister 的步驟。
// =====================================================================
// FloatLoginBar 上的登入按鈕
const LOGIN_ENTRY_SELECTORS = [
    '[class*="floatTop"] button[class*="loginBtn"]',
    'button[class*="loginBtn"]',
];
// PhoneLoginRegister 的表單欄位
const PHONE_INPUT_SELECTORS = [
    'input[name="phoneNumberOrEmail"]',
    'input[placeholder^="0"]',
    'input[placeholder*="手機" i]',
    'input[placeholder*="phone" i]',
];
const SECURITY_CODE_INPUT_SELECTORS = [
    'input[name="securityCode"]',
    'input[placeholder*="驗證碼" i]',
    'input[placeholder*="code" i]',
];
const PASSWORD_INPUT_SELECTORS = [
    'input[name="password"]',
    'input[type="password"]',
];
// 發送驗證碼按鈕（PhoneLoginRegister 的 .countdownBtn / .verifyWrap）
const SEND_CODE_SELECTORS = [
    '[class*="countdownBtn"]',
    '[class*="verifyWrap"] button',
    'button:has-text("Send")',
    'button:has-text("發送")',
    'button:has-text("獲取驗證碼")',
    'button:has-text("取得驗證碼")',
];
// 提交（登入 / 註冊）按鈕：PhoneLoginRegister .submitBtn
const SUBMIT_SELECTORS = [
    'button[class*="submitBtn"][type="submit"]',
    'button[class*="submitBtn"]',
    'button[type="submit"]',
];
// 三方登入按鈕：FacebookGoogleLogin / FacebookLogin / GoogleLogin 元件
const THIRD_PARTY_BUTTONS = [
    'img[src*="google" i]',
    'img[src*="facebook" i]',
    'img[src*="telegram" i]',
    'img[src*="line" i]',
    'button:has(img[src*="google" i])',
    'button:has(img[src*="facebook" i])',
    '[class*="thirdParty"]',
    '[class*="ThirdLogin"]',
    '[class*="FacebookLogin"]',
    '[class*="GoogleLogin"]',
];
// 滑動驗證
const SLIDE_CAPTCHA_SELECTORS = [
    '[class*="slide" i][class*="captcha" i]',
    '[class*="slider" i][class*="verify" i]',
    '[class*="SlideVerify"]',
    '[class*="verify-slide"]',
    ':text-matches("拖.*滑.*完成|向右滑動", "i")',
];
// 數字 / 圖形驗證碼
const NUMERIC_CAPTCHA_SELECTORS = [
    '[class*="numeric" i][class*="captcha" i]',
    '[class*="imgCaptcha"]',
    'img[src*="captcha" i]',
    'input[placeholder*="圖形驗證碼" i]',
];
// 登入頁背景 / 配置圖
const LOGIN_BG_IMAGE_SELECTORS = [
    '[class*="LoginRegister"] img[src]',
    '[class*="loginBg"] img',
    '[class*="logoWrap"] img',
];
// 登入頁載入完成的特徵
const LOGIN_PAGE_LOADED_SELECTORS = [
    'input[name="phoneNumberOrEmail"]',
    '[class*="loginRegiterTabsWrap"]',
    '[class*="formWrap"]',
];
/**
 * 開啟登入頁：點 FloatLoginBar 的登入按鈕，等到登入表單載入完成。
 * 行動版會 nav("/login") → 新頁面，PAGCOR 彈窗會重新出現，因此導航後必須再 dismissPopups。
 */
async function openLoginPanel(page, log) {
    const found = await (0, runner_1.firstVisible)(page, LOGIN_ENTRY_SELECTORS);
    if (!found)
        throw new Error('找不到 FloatLoginBar 的「登入」按鈕（[class*="loginBtn"]）');
    log(`點擊登入按鈕：${found.selector}`);
    await page.locator(found.selector).nth(found.index).click();
    await (0, runner_1.waitAndDismissPopups)(page, 1500);
    await (0, runner_1.expectVisible)(page, LOGIN_PAGE_LOADED_SELECTORS, '登入 / 註冊表單', 8000);
}
/**
 * 在登入 / 註冊表單填入帳號（沒提供就用測試手機號），然後點「發送驗證碼」。
 * 觸發後端產生驗證碼（圖形 / 滑動 / 數字皆同一個流程）。
 */
async function triggerCaptcha(page, account, log) {
    const phone = page.locator(PHONE_INPUT_SELECTORS.join(', ')).first();
    if (!(await phone.count()))
        throw new Error('登入表單上找不到手機 / Email 輸入框');
    const input = account || '09123456789';
    await phone.fill('').catch(() => undefined);
    await phone.fill(input);
    log(`已填入帳號：${input}`);
    const send = await (0, runner_1.firstVisible)(page, SEND_CODE_SELECTORS, 4000);
    if (!send) {
        throw new Error('找不到「發送驗證碼」按鈕（[class*="countdownBtn"]），無法觸發驗證碼');
    }
    log(`點擊發送驗證碼：${send.selector}`);
    await page.locator(send.selector).nth(send.index).click();
    await page.waitForTimeout(2000);
}
exports.loginTests = [
    // ---------- 登入 ----------
    {
        id: 'login.normal',
        category: '登入',
        topic: '登入',
        checkPoint: '正常登入（填手機 + 驗證碼後成功登入）',
        requiresLogin: true,
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            await openLoginPanel(page, ctx.log);
            const phoneInput = page.locator(PHONE_INPUT_SELECTORS.join(', ')).first();
            await phoneInput.fill(ctx.username);
            ctx.log(`已輸入帳號：${ctx.username}`);
            // 多數情況下需手機驗證碼；密碼登入是 Tab 2，這裡走 Tab 1 主流程。
            // 嘗試填密碼（若有顯示）；若沒有，等待 QA 在 Playwright 視窗手動輸入驗證碼。
            const pwd = page.locator(PASSWORD_INPUT_SELECTORS.join(', '));
            if ((await pwd.count()) && (await pwd.first().isVisible().catch(() => false))) {
                await pwd.first().fill(ctx.password);
                ctx.log('已輸入密碼');
            }
            else {
                ctx.log('（手機驗證碼登入流程：請在 Playwright 視窗自行輸入驗證碼後送出）');
            }
            const submit = await (0, runner_1.firstVisible)(page, SUBMIT_SELECTORS);
            if (!submit)
                throw new Error('找不到提交按鈕（[class*="submitBtn"]）');
            await page.locator(submit.selector).nth(submit.index).click();
            ctx.log('已送出登入');
            // 登入成功 → 應出現使用者餘額或頭像
            await page.waitForTimeout(3000);
            const ok = await (0, runner_1.firstVisible)(page, [
                '[class*="avatarWrap"]',
                '[class*="balanceWrap"]',
                '[class*="UserAvatar"]',
                '[class*="MoneyWrap"]',
                ':text-matches("\\$\\s*\\d", "i")',
            ], 8000);
            if (!ok)
                throw new Error('送出登入後沒看到登入後的版面（餘額 / 頭像）');
        },
    },
    {
        id: 'login.third-party',
        category: '登入',
        topic: '登入',
        checkPoint: '三方登入 (Google / Facebook / Telegram / Line)',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            await openLoginPanel(page, ctx.log);
            const found = await (0, runner_1.firstVisible)(page, THIRD_PARTY_BUTTONS, 5000);
            if (!found) {
                throw new Error('登入頁未顯示任何三方登入按鈕（Google / Facebook / Telegram / Line）');
            }
            ctx.log(`三方登入按鈕已顯示：${found.selector}`);
        },
    },
    {
        id: 'login.slide-captcha',
        category: '登入',
        topic: '登入',
        checkPoint: '登入滑動驗證 (後台需設為「滑動圖片驗證碼」)',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            await openLoginPanel(page, ctx.log);
            await triggerCaptcha(page, ctx.username, ctx.log);
            const found = await (0, runner_1.firstVisible)(page, SLIDE_CAPTCHA_SELECTORS, 5000);
            if (!found) {
                throw new Error('未顯示滑動驗證元件（後台「前台驗證碼類型」需切換為「滑動圖片驗證碼」）');
            }
            ctx.log(`滑動驗證元件已顯示：${found.selector}`);
        },
    },
    {
        id: 'login.numeric-captcha',
        category: '登入',
        topic: '登入',
        checkPoint: '登入數字驗證碼 (後台需設為「數字驗證碼」)',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            await openLoginPanel(page, ctx.log);
            await triggerCaptcha(page, ctx.username, ctx.log);
            const found = await (0, runner_1.firstVisible)(page, NUMERIC_CAPTCHA_SELECTORS, 5000);
            if (!found) {
                throw new Error('未顯示數字驗證碼元件（後台「前台驗證碼類型」需切換為「數字驗證碼」）');
            }
            ctx.log(`數字驗證碼元件已顯示：${found.selector}`);
        },
    },
    {
        id: 'login.bg-configured',
        category: '登入',
        topic: '登入',
        checkPoint: '後台有配置展示配置圖',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            await openLoginPanel(page, ctx.log);
            const found = await (0, runner_1.firstVisible)(page, LOGIN_BG_IMAGE_SELECTORS, 4000);
            if (!found) {
                throw new Error('登入頁找不到任何背景 / 配置圖');
            }
            const img = page.locator(found.selector).nth(found.index);
            const src = await img.getAttribute('src');
            ctx.log(`登入頁圖片 src=${src}`);
            if (!src)
                throw new Error('登入頁圖片 src 為空');
        },
    },
    {
        id: 'login.bg-default',
        category: '登入',
        topic: '登入',
        checkPoint: '後台未配置展示默認圖',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            await openLoginPanel(page, ctx.log);
            const found = await (0, runner_1.firstVisible)(page, LOGIN_BG_IMAGE_SELECTORS, 4000);
            if (!found) {
                throw new Error('登入頁未顯示任何圖片（即使後台未配置也應有默認圖）');
            }
            ctx.log(`登入頁顯示了預設 / 配置圖：${found.selector}`);
        },
    },
    // ---------- 註冊（與登入共用同一表單，僅驗證點不同） ----------
    {
        id: 'register.normal',
        category: '註冊',
        topic: '註冊',
        checkPoint: '正常註冊（手機 + 驗證碼表單可用，未存在的手機會走註冊流程）',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            await openLoginPanel(page, ctx.log);
            // 註冊與登入共用 PhoneLoginRegister，因此檢查同一個表單的 3 個關鍵元件。
            await (0, runner_1.expectVisible)(page, PHONE_INPUT_SELECTORS, '手機 / Email 欄位', 5000);
            await (0, runner_1.expectVisible)(page, SECURITY_CODE_INPUT_SELECTORS, '驗證碼欄位', 5000);
            const submit = await (0, runner_1.firstVisible)(page, SUBMIT_SELECTORS, 5000);
            if (!submit)
                throw new Error('找不到「註冊 / 登入」提交按鈕（[class*="submitBtn"]）');
            ctx.log(`註冊 / 登入 提交按鈕：${submit.selector}`);
        },
    },
    {
        id: 'register.third-party',
        category: '註冊',
        topic: '註冊',
        checkPoint: '三方快速註冊（顯示三方按鈕，與登入共用）',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            await openLoginPanel(page, ctx.log);
            const found = await (0, runner_1.firstVisible)(page, THIRD_PARTY_BUTTONS, 5000);
            if (!found) {
                throw new Error('登入 / 註冊表單未顯示任何三方按鈕（Google / Facebook / Telegram / Line）');
            }
            ctx.log(`三方按鈕：${found.selector}`);
        },
    },
    {
        id: 'register.slide-captcha',
        category: '註冊',
        topic: '註冊',
        checkPoint: '註冊滑動驗證 (後台需設為「滑動圖片驗證碼」)',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            await openLoginPanel(page, ctx.log);
            await triggerCaptcha(page, ctx.username, ctx.log);
            const found = await (0, runner_1.firstVisible)(page, SLIDE_CAPTCHA_SELECTORS, 5000);
            if (!found) {
                throw new Error('註冊頁未顯示滑動驗證元件（後台「前台驗證碼類型」需切換為「滑動圖片驗證碼」）');
            }
            ctx.log(`滑動驗證元件：${found.selector}`);
        },
    },
    {
        id: 'register.numeric-captcha',
        category: '註冊',
        topic: '註冊',
        checkPoint: '註冊驗證碼（圖形 / 數字驗證碼欄位顯示）',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            await openLoginPanel(page, ctx.log);
            await triggerCaptcha(page, ctx.username, ctx.log);
            const found = await (0, runner_1.firstVisible)(page, [...NUMERIC_CAPTCHA_SELECTORS, ...SECURITY_CODE_INPUT_SELECTORS], 5000);
            if (!found) {
                throw new Error('註冊頁未顯示驗證碼欄位 / 元件');
            }
            ctx.log(`驗證碼元件：${found.selector}`);
        },
    },
];
