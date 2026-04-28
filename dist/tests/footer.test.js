"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.footerTests = void 0;
const runner_1 = require("../runner");
// =====================================================================
// Footer 區塊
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
];
