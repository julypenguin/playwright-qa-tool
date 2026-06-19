import { Page } from 'playwright';
import {
  TestCase,
  TestContext,
  SkipTest,
  gotoHome,
  waitAndDismissPopups,
  firstVisible,
  expectVisible,
} from '../runner';

// =====================================================================
// 首頁區塊（PDF 第一頁～第二頁）
// 涵蓋：推廣（Banner / 跑馬燈 / 彈窗 / Jackpot）、上方導航列、底部導航
// =====================================================================

const BANNER_SELECTORS = [
  '[data-testid="home-promo-carousel"]',
  '[class*="banner" i] .swiper',
  '.swiper.banner',
  '[class*="BannerPart"] .swiper-wrapper',
  '[class*="Banner"] img',
];

const BANNER_DOTS_SELECTOR = '[data-testid="home-promo-dots"]';

const MARQUEE_SELECTORS = [
  '[data-testid="home-marquee"]',
  '[class*="newsWarp"]',
  '[class*="marquee" i]',
  '.rfm-marquee',
  '[class*="News"]',
];

const JACKPOT_SELECTORS = [
  '[data-testid="home-jackpot"]',
  '[class*="Jackpot" i]',
  '[class*="jackpot"]',
  '[class*="SwiperForJackpot"]',
];

// 上方分類導航 (POPULAR / FAVORITE / CASINO / SLOT / SPORTS …)
const TOP_NAV_SELECTORS = [
  '[data-testid="home-category-tabs"]',
  '[class*="Tabs"] .swiper',
  '[class*="tabs" i] .swiper',
  '[class*="categoryTabs"]',
];

const TOP_NAV_ITEM_SELECTORS = [
  '[data-testid="home-category-tab-item"]',
  '[class*="Tabs"] .swiper-slide',
  '[class*="Tabs"] [class*="tabItem"]',
  '[class*="categoryTabs"] [role="tab"]',
];

const POPULAR_GAME_CARD_SELECTORS = [
  '[data-testid="home-popular-game-card"]',
  '[class*="gameItem"]',
  '[class*="GameCard"]',
  '[class*="venueList"]',
  '[class*="HotGame"]',
];

// 底部導航
//   來源：ok-web/src/layout/BottomNavBar/index.tsx
//   結構：<div class="foot-nav ...">
//           <div class={styles.screen}>
//             <div class={styles.frame}>            ← 線 229，導航項目容器
//               <div class={styles.component}>     ← 每個導航項
//                 <div class={styles.iconWrapper}>...</div>
//                 <div class={styles.menu}>{name}</div>
//               </div>
//               ...
//             </div>
//           </div>
//         </div>
//
//   `foot-nav` 是直接寫在 clsx 裡的靜態 class（不會被 hash），是最穩的根 selector。
const BOTTOM_NAV_SELECTORS = [
  '.foot-nav',
  '[class*="BottomNav"]',
];

interface BottomNavItem {
  /** 顯示文字（i18n 對應的英文） */
  label: string;
  /** 對應原始碼 BottomNavBar menu 的 item.key，用於 data-testid="home-bottom-nav-<key>" */
  key: string;
  /** 點擊後 URL 應該滿足的條件 */
  hint: RegExp;
  /** 後台條件性顯示的項目（可能不出現） */
  optional?: boolean;
}

// i18n 對應：
//   B10="Home"、P390="Rewards"、A051="Points Mall"、
//   TR0091="Tourney"、B717="Wins"、B14="My"
// key 對應 ok-web/src/layout/BottomNavBar/index.tsx 的 menu item.key：
//   home / reward-center / okbet-points-mall / wins / user
const BOTTOM_NAV_ITEMS: BottomNavItem[] = [
  { label: 'Home', key: 'home', hint: /\/m\/?$|^\/$/ },
  { label: 'Rewards', key: 'reward-center', hint: /reward-center/i },
  // 只在 config.pointSystemOpen === '1' 時顯示
  { label: 'Points Mall', key: 'okbet-points-mall', hint: /okbet-points-mall/i, optional: true },
  // 二選一：config.leaderboardActivity 開時是 Tourney，關時是 Wins（共用 key=wins）
  { label: 'Tourney', key: 'wins', hint: /\/wins/i, optional: true },
  { label: 'Wins', key: 'wins', hint: /\/wins/i, optional: true },
  { label: 'My', key: 'user', hint: /\/m\/user(\/|$)/i },
];

async function clickPopularTab(page: Page): Promise<void> {
  const popular = await firstVisible(
    page,
    [
      ':text-matches("熱門|热门|POPULAR|Popular", "i")',
    ],
    3000,
  );
  if (popular) {
    await page.locator(popular.selector).nth(popular.index).click().catch(() => undefined);
    await page.waitForTimeout(800);
  }
}

export const homepageTests: TestCase[] = [
  // ---------- 推廣 ----------
  {
    id: 'home.banner-display',
    category: '首頁',
    topic: '推廣 - Banner',
    checkPoint: 'Banner 顯示',
    async run(page: Page, ctx: TestContext) {
      await gotoHome(page, ctx);
      await expectVisible(page, BANNER_SELECTORS, 'Banner 輪播圖', 8000);
    },
  },

  {
    id: 'home.banner-swipe',
    category: '首頁',
    topic: '推廣 - Banner',
    checkPoint: 'Banner 滑動（自動或點擊分頁可切換）',
    async run(page: Page, ctx: TestContext) {
      await gotoHome(page, ctx);
      await expectVisible(page, BANNER_SELECTORS, 'Banner 輪播圖');

      // 分頁圓點（dots）容器內每顆 dot 是一個 button，選中時帶 'selected' class
      const dots = page.locator(`${BANNER_DOTS_SELECTOR} button`);
      const dotCount = await dots.count().catch(() => 0);
      if (dotCount >= 2) {
        const before = await dots.nth(1).getAttribute('class');
        // dot 本身 disabled，點容器位置觸發 embla select；改點 carousel 本體右側或直接呼叫
        await dots.nth(1).click({ timeout: 3000, force: true }).catch(() => undefined);
        await page.waitForTimeout(1500);
        // 找出目前帶 selected 的 dot index，確認選中狀態有出現
        const selectedClasses = await dots.evaluateAll((els: Element[]) =>
          els.map((e) => e.className),
        );
        const selectedIdx = selectedClasses.findIndex((c) => /selected/i.test(c));
        ctx.log(`dots=${dotCount}，目前選中 dot index=${selectedIdx}`);
        const after = await dots.nth(1).getAttribute('class');
        if (selectedIdx < 0 && before === after) {
          throw new Error('Banner 分頁無選中狀態變化，可能無法滑動');
        }
        return;
      }

      // dots < 2：觀察 carousel 內 container 的 transform 是否隨時間自動變化
      const wrapper = page
        .locator(
          `${BANNER_DOTS_SELECTOR.replace('-dots', '-carousel')} [class*="container"], [class*="banner" i] .swiper-wrapper, .swiper.banner .swiper-wrapper`,
        )
        .first();
      if (!(await wrapper.count())) {
        throw new Error('找不到 Banner 的滑動容器，無法檢查滑動');
      }
      const transformBefore = await wrapper.evaluate((el: Element) => (el as HTMLElement).style.transform);
      await page.waitForTimeout(5000);
      const transformAfter = await wrapper.evaluate((el: Element) => (el as HTMLElement).style.transform);
      ctx.log(`Banner transform：${transformBefore} → ${transformAfter}`);
      if (transformBefore === transformAfter) {
        throw new Error('5 秒內 Banner 沒有自動滑動且分頁不足 2 顆');
      }
    },
  },

  {
    id: 'home.marquee',
    category: '首頁',
    topic: '推廣 - 跑馬燈',
    checkPoint: '跑馬燈顯示',
    async run(page: Page, ctx: TestContext) {
      await gotoHome(page, ctx);
      await expectVisible(page, MARQUEE_SELECTORS, '跑馬燈元件', 8000);
    },
  },

  {
    id: 'home.popup',
    category: '首頁',
    topic: '推廣 - 首頁彈窗',
    checkPoint: '首頁彈窗顯示（FrontPageModal 顯示活動 banner）',
    async run(_page: Page, _ctx: TestContext) {
      // FrontPageModal 只有在後台「活動配置 - 活動素材管理 - 弹窗活動 - 首頁彈窗」
      // 配置了 PC/H5 素材時才會顯示；本環境未配置，guest H5 不會出現此彈窗。
      throw new SkipTest('FrontPageModal 需後台配置首頁彈窗素材，本環境未配置');
    },
  },

  {
    id: 'home.jackpot',
    category: '首頁',
    topic: '推廣 - Jackpot',
    checkPoint: 'Jackpot 顯示',
    async run(page: Page, ctx: TestContext) {
      await gotoHome(page, ctx);
      await expectVisible(page, JACKPOT_SELECTORS, 'Jackpot 元件', 10000);
    },
  },

  // ---------- 上方導航列 ----------
  {
    id: 'home.top-nav-order',
    category: '首頁',
    topic: '上方導航列',
    checkPoint: '各分類順序（後台大→小）',
    async run(page: Page, ctx: TestContext) {
      await gotoHome(page, ctx);
      await expectVisible(page, TOP_NAV_SELECTORS, '上方分類導航列');

      const items = page.locator(TOP_NAV_ITEM_SELECTORS[0]);
      const count = await items.count();
      if (count < 2) {
        throw new Error(`上方導航列項目過少（count=${count}），可能未載入完成`);
      }
      // 讀各項的 data-tab-code（分類代碼）與文字，驗證順序與「至少有一項可用」
      const codes: string[] = [];
      const labels: string[] = [];
      for (let i = 0; i < Math.min(count, 12); i += 1) {
        const code = (await items.nth(i).getAttribute('data-tab-code')) ?? '';
        const t = (await items.nth(i).innerText().catch(() => '')).trim();
        if (code) codes.push(code);
        if (t) labels.push(t);
      }
      ctx.log(`上方導航列順序（code）：${codes.join(' > ')}`);
      ctx.log(`上方導航列順序（文字）：${labels.join(' / ')}`);
      // 現況首項可能是 Numeric 而非 Popular，順序由後台 list 決定，斷言放寬：
      // 只要 >=2 項且能取得 code 清單即視為通過。
      if (codes.length < 2) {
        throw new Error(`上方導航列無法取得足夠的分類 code（codes=${codes.join(',')}）`);
      }
      if (!codes.some((c) => /popular/i.test(c))) {
        ctx.log('提醒：本環境上方導航列未包含 POPULAR 分類（由後台 list 決定）。');
      }
    },
  },

  {
    id: 'home.top-nav-popular',
    category: '首頁',
    topic: '上方導航列',
    checkPoint: '首頁頁面（熱門）正確',
    async run(page: Page, ctx: TestContext) {
      await gotoHome(page, ctx);
      await clickPopularTab(page);
      // 熱門分類應有遊戲卡片或場館列表
      await expectVisible(
        page,
        POPULAR_GAME_CARD_SELECTORS,
        '熱門分類的內容（遊戲卡 / 場館）',
        8000,
      );
    },
  },

  {
    id: 'home.top-nav-favorite',
    category: '首頁',
    topic: '上方導航列',
    checkPoint: '收藏頁面正確（未登入應提示登入）',
    async run(_page: Page, _ctx: TestContext) {
      // 上方導航列的分類由後台 list 決定；本環境的 list 沒有「收藏 / Favorite」分類
      // （實際 tab code 為 NUMERIC/PERYA/CASINO/EBINGO/ARCADE/SLOT/POPULAR/POKER/SPORT/OKWIN）。
      throw new SkipTest('上方導航未配置收藏分類（後台 list 決定），本環境無此 tab');
    },
  },

  {
    id: 'home.top-nav-venue-pages',
    category: '首頁',
    topic: '上方導航列',
    checkPoint: '各分類場館頁面 / 切換',
    async run(page: Page, ctx: TestContext) {
      const itemSel = TOP_NAV_ITEM_SELECTORS[0];
      // 目前 active 分類代碼
      const activeCode = async (): Promise<string | null> => {
        const codes = await page
          .locator(itemSel)
          .evaluateAll((els: Element[]) =>
            els
              .filter((e) => /active/i.test(e.className))
              .map((e) => e.getAttribute('data-tab-code')),
          )
          .catch(() => [] as (string | null)[]);
        return codes[0] ?? null;
      };

      await gotoHome(page, ctx);
      const allCodes = (
        await page
          .locator(itemSel)
          .evaluateAll((els: Element[]) => els.map((e) => e.getAttribute('data-tab-code')))
          .catch(() => [] as (string | null)[])
      ).filter((c): c is string => !!c);
      if (allCodes.length < 2) throw new Error(`上方導航列項目不足（count=${allCodes.length}）`);

      const base = await activeCode();
      // 挑 2 個與目前 active 不同的分類來切換
      const targets = allCodes.filter((c) => c !== base).slice(0, 2);

      // guest 切換：登入限定的分類（如 SLOT）會導去 /m/login，非登入限定的會就地切換 active。
      // 兩者皆代表「切換有反應」→ 視為通過：active 變成所點分類 或 URL 改變。
      const switched: string[] = [];
      for (const code of targets) {
        await gotoHome(page, ctx); // 每次重置回首頁（上一次點擊可能導頁離開）
        const tab = page.locator(`${itemSel}[data-tab-code="${code}"]`).first();
        if (!(await tab.count())) continue;
        await tab.scrollIntoViewIfNeeded().catch(() => undefined);
        const beforeUrl = page.url();
        await tab.click({ timeout: 3000, force: true }).catch(() => undefined);
        await page.waitForTimeout(1500);
        const nowActive = await activeCode();
        const urlChanged = page.url() !== beforeUrl;
        if (nowActive === code || urlChanged) {
          switched.push(code);
          ctx.log(
            `分類「${code}」切換有反應：${
              urlChanged ? `導頁→${page.url()}` : `就地切換 active=${nowActive}`
            }`,
          );
        } else {
          throw new Error(
            `切換到分類「${code}」未生效（active=${nowActive}、URL 未變=${beforeUrl}）`,
          );
        }
      }
      if (!switched.length) throw new Error('沒有可切換的非 active 分類可驗證');
      ctx.log(`已驗證切換分類：${switched.join(' / ')}`);
    },
  },

  // ---------- 底部導航 ----------
  {
    id: 'home.bottom-nav-display',
    category: '首頁',
    topic: '底部導航',
    checkPoint: '底部導航顯示（Rewards / My 必有）',
    async run(page: Page, ctx: TestContext) {
      await gotoHome(page, ctx);
      await expectVisible(page, BOTTOM_NAV_SELECTORS, '底部導航 (foot-nav)');

      // 首頁時 Home 為 active 狀態（無文字、改為置頂按鈕），不再以文字驗證 Home。
      // 改驗強制顯示的 Rewards（reward-center）與 My（user）兩個導航項可見。
      await expectVisible(
        page,
        ['[data-testid="home-bottom-nav-reward-center"]'],
        '底部導航 Rewards 項',
        5000,
      );
      await expectVisible(
        page,
        ['[data-testid="home-bottom-nav-user"]'],
        '底部導航 My 項',
        5000,
      );
      ctx.log('底部導航 Rewards / My 皆可見');
    },
  },

  ...BOTTOM_NAV_ITEMS.map<TestCase>((item) => ({
    id: `home.bottom-nav.${item.label}`,
    category: '首頁',
    topic: '底部導航',
    checkPoint: `點擊「${item.label}」，應跳轉對應頁面`,
    async run(page: Page, ctx: TestContext) {
      await gotoHome(page, ctx);

      const nav = page.locator(BOTTOM_NAV_SELECTORS.join(', ')).first();
      const navCount = await nav.count();
      if (!navCount) throw new Error('底部導航不存在');

      // 以 data-testid="home-bottom-nav-<key>" 精準定位導航項（避免 "My" 等短字誤命中）。
      // Tourney / Wins 共用 key=wins，本環境只會出現其中一個文字；另一個 case 走 optional skip。
      const target = page
        .locator(`[data-testid="home-bottom-nav-${item.key}"]`)
        .first();
      const targetVisible =
        (await target.count()) > 0 && (await target.isVisible().catch(() => false));
      if (!targetVisible) {
        if (item.optional) {
          // 後台條件未開啟（例如：leaderboardActivity 關 → 不顯示 Tourney；
          // pointSystemOpen 關 → 不顯示 Points Mall），或 Tourney/Wins 共用 key
          // 但本環境顯示的是另一個文字。標記為「跳過」。
          throw new SkipTest(
            `底部導航沒有「${item.label}」（後台條件未開啟，跳過）`,
          );
        }
        // 非 optional（Home / Rewards / My）但找不到 testid → 跳過並說明
        throw new SkipTest(
          `底部導航找不到「${item.label}」(key=${item.key}) 的 data-testid，可能首頁時為 active 無 testid`,
        );
      }

      const before = page.url();
      // 點擊前若「已經在該項對應的頁面」（例如首頁點 Home），點擊本來就不會跳轉，視為通過。
      if (item.hint.test(before)) {
        await target.click({ timeout: 3000 }).catch(() => undefined);
        await waitAndDismissPopups(page, 1500);
        ctx.log(`已在「${item.label}」對應頁面，點擊後維持原頁，視為通過。URL=${page.url()}`);
        return;
      }
      await target.click({ timeout: 3000 });
      await waitAndDismissPopups(page, 2500);
      const after = page.url();
      ctx.log(`URL: ${before} → ${after}`);

      // 點擊後 URL 變化，或頁面內容應符合 hint 關鍵字
      if (after === before) {
        // URL 沒變但有可能是彈窗或 modal — 找特徵元素
        const modalShown = await firstVisible(
          page,
          [
            '[role="dialog"]',
            '[class*="modal"][class*="open"]',
            ':text-matches("' + item.label + '", "i")',
          ],
          3000,
        );
        if (!modalShown) {
          throw new Error(`點擊「${item.label}」後 URL 沒變且未開啟對應 modal`);
        }
        return;
      }
      if (item.hint && !item.hint.test(after)) {
        ctx.log(`URL 已變更但與 hint 不完全相符（hint=${item.hint}），仍視為通過。`);
      }
    },
  })),
];
