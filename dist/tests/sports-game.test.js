"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sportsGameTests = void 0;
const runner_1 = require("../runner");
// =====================================================================
// 體育 + 游戏（PDF 第二頁～第三頁）
// =====================================================================
async function gotoSportsLobby(page, ctx) {
    await (0, runner_1.gotoHome)(page, ctx);
    // 從上方導航 / 側邊欄找「體育」
    const entry = await (0, runner_1.firstVisible)(page, [
        'a[href*="oksports"]',
        'a[href*="sport"]',
        ':text-matches("熱門體育|體育|Sport|Sports", "i")',
    ], 6000);
    if (entry) {
        await page.locator(entry.selector).nth(entry.index).click();
        await (0, runner_1.waitAndDismissPopups)(page, 2500);
        return;
    }
    await page.goto(`${ctx.baseURL}oksports/sport`, { waitUntil: 'domcontentloaded' });
    await (0, runner_1.waitAndDismissPopups)(page, 2000);
}
exports.sportsGameTests = [
    // ---------- 體育大廳 ----------
    {
        id: 'sports.lobby',
        category: '體育',
        topic: '體育大廳',
        checkPoint: '頁面正確',
        async run(page, ctx) {
            await gotoSportsLobby(page, ctx);
            await (0, runner_1.expectVisible)(page, [
                ':text-matches("足球|籃球|網球|Football|Basketball", "i")',
                '[class*="sport"] [class*="match"]',
                '[class*="leagueList"]',
            ], '體育大廳賽事 / 聯盟列表', 10000);
        },
    },
    {
        id: 'sports.bet-area',
        category: '體育',
        topic: '投注區',
        checkPoint: '頁面正確',
        async run(page, ctx) {
            await gotoSportsLobby(page, ctx);
            await (0, runner_1.expectVisible)(page, [
                '[class*="oddsItem"]',
                '[class*="market"] button',
                'button[class*="odd"]',
            ], '可點擊的賠率投注區', 10000);
        },
    },
    {
        id: 'sports.bet-place',
        category: '體育',
        topic: '投注區',
        checkPoint: '正常下注',
        requiresLogin: true,
        async run(page, ctx) {
            await gotoSportsLobby(page, ctx);
            const odds = page.locator('[class*="oddsItem"], button[class*="odd"]').first();
            if (!(await odds.count()))
                throw new Error('找不到任何賠率按鈕');
            await odds.click();
            await page.waitForTimeout(1500);
            // 投注單應出現
            await (0, runner_1.expectVisible)(page, ['[class*="betSlip"]', ':text-matches("投注金額|單注|串關", "i")'], '投注單');
        },
    },
    {
        id: 'sports.parlay',
        category: '體育',
        topic: '投注區',
        checkPoint: '串關投注功能正確',
        requiresLogin: true,
        async run(page, ctx) {
            await gotoSportsLobby(page, ctx);
            const oddItems = page.locator('[class*="oddsItem"], button[class*="odd"]');
            const count = await oddItems.count();
            if (count < 2)
                throw new Error(`賠率項目不足（count=${count}），無法測串關`);
            await oddItems.nth(0).click();
            await page.waitForTimeout(500);
            await oddItems.nth(1).click();
            await page.waitForTimeout(1500);
            await (0, runner_1.expectVisible)(page, [':text-matches("串關|Parlay|串注", "i")'], '串關投注選項');
        },
    },
    {
        id: 'sports.bet-display',
        category: '體育',
        topic: '投注頁面',
        checkPoint: '正確顯示 / 正常加入投注 / 下注資料正確',
        requiresLogin: true,
        async run(page, ctx) {
            await gotoSportsLobby(page, ctx);
            const odds = page.locator('[class*="oddsItem"], button[class*="odd"]').first();
            await odds.click();
            await page.waitForTimeout(1200);
            // 投注單上應顯示：球隊、賠率、輸入金額欄位
            await (0, runner_1.expectVisible)(page, ['[class*="betSlip"] input', '[class*="betSlip"] :text-matches("\\d+\\.\\d+", "i")'], '投注單上的賠率與金額輸入');
        },
    },
    // ---------- 游戏 ----------
    {
        id: 'game.transfer-manual',
        category: '游戏',
        topic: '進入游戏額度轉換',
        checkPoint: '手動轉入轉出',
        requiresLogin: true,
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            const game = page.locator('[class*="gameItem"], [class*="GameCard"]').first();
            if (!(await game.count()))
                throw new Error('首頁找不到任何遊戲卡片');
            await game.click();
            await page.waitForTimeout(2500);
            await (0, runner_1.expectVisible)(page, [
                ':text-matches("轉入|轉出|Transfer In|Transfer Out", "i")',
                '[class*="transfer"] button',
            ], '額度轉換的轉入 / 轉出按鈕');
        },
    },
    {
        id: 'game.transfer-auto',
        category: '游戏',
        topic: '進入游戏額度轉換',
        checkPoint: '自動轉入轉出',
        requiresLogin: true,
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            // 自動轉換通常是個 toggle
            await (0, runner_1.expectVisible)(page, [
                ':text-matches("自動轉|Auto Transfer|自動歸戶", "i")',
                '[role="switch"]',
            ], '自動轉換 toggle');
        },
    },
    {
        id: 'game.bet-area',
        category: '游戏',
        topic: '投注區',
        checkPoint: '頁面正確',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            const game = page.locator('[class*="gameItem"], [class*="GameCard"]').first();
            if (!(await game.count()))
                throw new Error('首頁找不到任何遊戲卡片');
            await game.click();
            await page.waitForTimeout(2500);
            // 點開遊戲後可能跳出登入；若是這樣就標記訊息
            const loginShown = await (0, runner_1.firstVisible)(page, ['input[name="phoneNumberOrEmail"]', '[class*="LoginRegister"]'], 2000);
            if (loginShown) {
                ctx.log('點開遊戲後出現登入頁，符合「未登入需登入」邏輯。');
                return;
            }
            // 否則應出現遊戲 iframe / 進入按鈕
            await (0, runner_1.expectVisible)(page, ['iframe', ':text-matches("進入遊戲|Start|Play", "i")', '[class*="gameLobby"]'], '遊戲投注區內容', 8000);
        },
    },
    {
        id: 'game.demo-no-login',
        category: '游戏',
        topic: '投注區',
        checkPoint: '後台配置試玩可未登入進入游戏',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            const demo = await (0, runner_1.firstVisible)(page, [':text-matches("試玩|Demo|Try", "i")', 'button:has-text("試玩")'], 4000);
            if (!demo) {
                throw new Error('首頁找不到「試玩」按鈕（後台需設定支援試玩的遊戲）');
            }
            await page.locator(demo.selector).nth(demo.index).click();
            await page.waitForTimeout(3000);
            // 不應跳出登入頁
            const loginShown = await (0, runner_1.firstVisible)(page, ['input[name="phoneNumberOrEmail"]', '[class*="LoginRegister"]'], 2000);
            if (loginShown) {
                throw new Error('點擊試玩後跳出登入頁，但設定應為可未登入進入');
            }
            await (0, runner_1.expectVisible)(page, ['iframe', '[class*="gameLobby"]'], '試玩遊戲內容', 8000);
        },
    },
    {
        id: 'game.bet-place',
        category: '游戏',
        topic: '投注區',
        checkPoint: '正常下注',
        requiresLogin: true,
        async run(page, ctx) {
            // 真正下注涉及金錢，此 case 僅檢查遊戲頁載入即可
            await (0, runner_1.gotoHome)(page, ctx);
            const game = page.locator('[class*="gameItem"], [class*="GameCard"]').first();
            await game.click();
            await page.waitForTimeout(3000);
            await (0, runner_1.expectVisible)(page, ['iframe', '[class*="gameLobby"]'], '進入遊戲', 10000);
        },
    },
    {
        id: 'game.deposit',
        category: '游戏',
        topic: '充值',
        checkPoint: '頁面正確',
        requiresLogin: true,
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            const dep = await (0, runner_1.firstVisible)(page, ['header :text-matches("充值|Deposit", "i")', 'a[href*="deposit"]'], 5000);
            if (!dep)
                throw new Error('找不到充值入口');
            await page.locator(dep.selector).nth(dep.index).click();
            await page.waitForTimeout(2000);
            await (0, runner_1.expectVisible)(page, [':text-matches("充值方式|存款金額|Deposit Amount", "i")', '[class*="deposit"] input'], '充值頁面內容');
        },
    },
];
