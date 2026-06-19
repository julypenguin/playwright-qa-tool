import { Page } from 'playwright';
import {
  TestCase,
  TestContext,
  gotoHome,
  firstVisible,
} from '../runner';

// =====================================================================
// Footer 區塊
// =====================================================================

const FOOTER_SELECTORS = [
  '[data-testid="footer-container"]',
  'footer',
  '[class*="Footer"]',
  '[class*="footer"]',
];

export const footerTests: TestCase[] = [
  {
    id: 'footer.display',
    category: 'Footer',
    topic: 'Footer 展示',
    checkPoint: '展示正確，無缺少 / 跑版',
    async run(page: Page, ctx: TestContext) {
      await gotoHome(page, ctx);

      // footer-container 內層內容由 framer-motion useInView 包住，
      // 需捲入視窗 (inView) 才會渲染 AboutUs/Faqs/Copyright 等內容
      const containerSel = '[data-testid="footer-container"]';
      await page
        .locator(containerSel)
        .scrollIntoViewIfNeeded()
        .catch(() => {
          // fallback：直接捲到底部
          return page.evaluate(() =>
            window.scrollTo(0, document.body.scrollHeight),
          );
        });
      await page.waitForTimeout(1500);

      const footer = await firstVisible(page, FOOTER_SELECTORS, 8000);
      if (!footer) throw new Error('找不到 Footer 區塊');

      const el = page.locator(footer.selector).first();

      // 檢查容器可見
      if (!(await el.isVisible())) {
        throw new Error('Footer 容器不可見');
      }

      // 檢查 Footer 區塊的高度，避免 0 高度（跑版）
      const box = await el.boundingBox();
      if (!box || box.height <= 0) {
        throw new Error(`Footer 高度異常：${box ? box.height : 'null'}px`);
      }

      // inView 觸發後應渲染出 AboutUs/Faqs/Copyright 等文字
      const text = (await el.innerText().catch(() => '')).trim();
      ctx.log(`Footer 文字長度=${text.length}，預覽=${text.slice(0, 80).replace(/\s+/g, ' ')}…`);
      if (text.length <= 20) {
        throw new Error('Footer 內容過短，inView 後內容未渲染或跑版');
      }
    },
  },
];
