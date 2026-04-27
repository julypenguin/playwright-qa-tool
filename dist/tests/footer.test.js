"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.footerTests = void 0;
const runner_1 = require("../runner");
// =====================================================================
// Footer + 本周需求同步（PDF 第四頁）
// =====================================================================
const FOOTER_SELECTORS = [
    'footer',
    '[class*="Footer"]',
    '[class*="footer"]',
];
exports.footerTests = [
    {
        id: 'footer.display',
        category: 'Footer',
        topic: 'Footer 展示',
        checkPoint: '展示正確，無缺少 / 跑版',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            // 滾到底部
            await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
            await page.waitForTimeout(1500);
            const footer = await (0, runner_1.firstVisible)(page, FOOTER_SELECTORS, 8000);
            if (!footer)
                throw new Error('找不到 Footer 區塊');
            const el = page.locator(footer.selector).first();
            const text = (await el.innerText().catch(() => '')).trim();
            ctx.log(`Footer 文字長度=${text.length}，預覽=${text.slice(0, 80).replace(/\s+/g, ' ')}…`);
            if (text.length < 20) {
                throw new Error('Footer 內容過短，可能跑版或缺少資訊');
            }
            // 檢查 Footer 區塊的高度，避免 0 高度（跑版）
            const box = await el.boundingBox();
            if (!box || box.height < 30) {
                throw new Error(`Footer 高度異常：${box ? box.height : 'null'}px`);
            }
        },
    },
    // 本周需求同步：PDF 第四頁列出的功能名稱，當作待人工檢查的提示性測試
    ...[
        '游戏挑戰賽 - 常規游戏維度',
        'Acewin 廠商 jackpot 輪播',
        'WOWGames 每日簽到活動彈窗 - 文案調整',
        '前台 - VIP Club 獎勵調整',
        'VP 游戏預約活動',
        '前台 - 彈窗提示語調整',
        '彈窗展示優化',
        '體育規則文案更新',
        '前端界面時間相關文案修改',
        'okbet 排行榜新增 ID 跳轉',
    ].map((name, idx) => ({
        id: `weekly.${idx}`,
        category: '本周需求同步',
        topic: name,
        checkPoint: '此項屬於本周需求，需人工目視檢查（測試僅驗證頁面可開）',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            ctx.log(`本周需求項目「${name}」需依規格手動驗證；自動化僅確認首頁正常載入。`);
        },
    })),
];
