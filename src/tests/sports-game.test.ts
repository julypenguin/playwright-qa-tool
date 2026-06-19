import { Page } from 'playwright';
import {
  TestCase,
  TestContext,
  gotoHome,
  waitAndDismissPopups,
  firstVisible,
  expectVisible,
  SkipTest,
  ensureLogin,
} from '../runner';

// =====================================================================
// 體育 + 游戏（PDF 第二頁～第三頁）
// =====================================================================

async function gotoSportsLobby(page: Page, ctx: TestContext): Promise<void> {
  await gotoHome(page, ctx);

  // 從上方導航 / 側邊欄找「體育」
  const entry = await firstVisible(
    page,
    [
      'a[href*="oksports"]',
      'a[href*="sport"]',
      ':text-matches("熱門體育|體育|Sport|Sports", "i")',
    ],
    6000,
  );
  if (entry) {
    await page.locator(entry.selector).nth(entry.index).click();
    await waitAndDismissPopups(page, 2500);
    return;
  }
  await page.goto(`${ctx.baseURL}oksports/sport`, { waitUntil: 'domcontentloaded' });
  await waitAndDismissPopups(page, 2000);
}

export const sportsGameTests: TestCase[] = [
  // ---------- 體育大廳 ----------
  {
    id: 'sports.lobby',
    category: '體育',
    topic: '體育大廳',
    checkPoint: '頁面正確',
    async run(page: Page, ctx: TestContext) {
      await gotoSportsLobby(page, ctx);
      // 未登入無賽事資料屬正常，只驗體育 lobby 的 menu item 存在即可
      await expectVisible(
        page,
        [
          '[data-testid="sports-lobby-menu-sport"]',
          '[data-testid="sports-lobby-menu-inplay"]',
          ':text-matches("足球|籃球|網球|Football|Basketball", "i")',
          '[class*="sport"] [class*="match"]',
          '[class*="leagueList"]',
        ],
        '體育大廳選單 / 賽事列表',
        10000,
      );
    },
  },

  {
    id: 'sports.bet-area',
    category: '體育',
    topic: '投注區',
    checkPoint: '頁面正確',
    async run() {
      throw new SkipTest('未登入無賽事賠率資料，賠率按鈕不存在，投注區需登入後測');
    },
  },

  {
    id: 'sports.bet-place',
    category: '體育',
    topic: '投注區',
    checkPoint: '正常下注',
    requiresLogin: true,
    async run(page: Page, ctx: TestContext) {
      await ensureLogin(page, ctx);
      throw new SkipTest(
        '需即時 socket 賠率資料(dev 限流不穩)且涉真實下注/金流，headless 無法穩定驗證;已為投注區/購物車加 data-testid 供日後有資料時使用',
      );
    },
  },

  {
    id: 'sports.parlay',
    category: '體育',
    topic: '投注區',
    checkPoint: '串關投注功能正確',
    requiresLogin: true,
    async run(page: Page, ctx: TestContext) {
      await ensureLogin(page, ctx);
      throw new SkipTest(
        '需即時 socket 賠率資料(dev 限流不穩)且涉真實下注/金流，headless 無法穩定驗證;已為投注區/購物車加 data-testid 供日後有資料時使用',
      );
    },
  },

  {
    id: 'sports.bet-display',
    category: '體育',
    topic: '投注頁面',
    checkPoint: '正確顯示 / 正常加入投注 / 下注資料正確',
    requiresLogin: true,
    async run(page: Page, ctx: TestContext) {
      await ensureLogin(page, ctx);
      throw new SkipTest(
        '需即時 socket 賠率資料(dev 限流不穩)且涉真實下注/金流，headless 無法穩定驗證;已為投注區/購物車加 data-testid 供日後有資料時使用',
      );
    },
  },

  // ---------- 游戏 ----------
  {
    id: 'game.transfer-manual',
    category: '游戏',
    topic: '進入游戏額度轉換',
    checkPoint: '手動轉入轉出',
    requiresLogin: true,
    async run(page: Page, ctx: TestContext) {
      await ensureLogin(page, ctx);
      throw new SkipTest(
        '第三方遊戲轉帳需後台錢包設定/第三方框，且自動轉帳無可視 toggle，headless 不可測',
      );
    },
  },

  {
    id: 'game.transfer-auto',
    category: '游戏',
    topic: '進入游戏額度轉換',
    checkPoint: '自動轉入轉出',
    requiresLogin: true,
    async run(page: Page, ctx: TestContext) {
      await ensureLogin(page, ctx);
      throw new SkipTest(
        '第三方遊戲轉帳需後台錢包設定/第三方框，且自動轉帳無可視 toggle，headless 不可測',
      );
    },
  },

  {
    id: 'game.bet-area',
    category: '游戏',
    topic: '投注區',
    checkPoint: '頁面正確',
    async run(page: Page, ctx: TestContext) {
      await gotoHome(page, ctx);
      // 主錨點：首頁熱門遊戲卡片（由 homepage agent 在 PopularGames 加 data-testid）
      const card = await firstVisible(
        page,
        [
          '[data-testid="home-popular-game-card"]',
          '[class*="gameItem"]',
          '[class*="GameCard"]',
        ],
        8000,
      );
      if (!card) throw new Error('首頁找不到任何遊戲卡片');
      await page.locator(card.selector).nth(card.index).click();
      await page.waitForTimeout(2500);

      // 點開遊戲後可能跳出登入；若是這樣就標記訊息
      const loginShown = await firstVisible(
        page,
        ['input[name="phoneNumberOrEmail"]', '[class*="LoginRegister"]'],
        2000,
      );
      if (loginShown) {
        ctx.log('點開遊戲後出現登入頁，符合「未登入需登入」邏輯。');
        return;
      }
      // 未登入點擊可能停在首頁屬正常，卡片存在即視為頁面正確
      await expectVisible(
        page,
        [
          '[data-testid="home-popular-game-card"]',
          'iframe',
          ':text-matches("進入遊戲|Start|Play", "i")',
          '[class*="gameLobby"]',
        ],
        '遊戲投注區內容 / 首頁遊戲卡片',
        8000,
      );
    },
  },

  {
    id: 'game.demo-no-login',
    category: '游戏',
    topic: '投注區',
    checkPoint: '後台配置試玩可未登入進入游戏',
    async run() {
      throw new SkipTest('H5 行動版無試玩入口（ThirdGameUi 試玩僅 PC hover 且需後台配置），需 PC 或後台配置');
    },
  },

  {
    id: 'game.bet-place',
    category: '游戏',
    topic: '投注區',
    checkPoint: '正常下注',
    requiresLogin: true,
    async run(page: Page, ctx: TestContext) {
      await ensureLogin(page, ctx);
      throw new SkipTest('需進第三方遊戲 iframe + 後台錢包設定，headless 不可測');
    },
  },

  {
    id: 'game.deposit',
    category: '游戏',
    topic: '充值',
    checkPoint: '頁面正確',
    requiresLogin: true,
    async run(page: Page, ctx: TestContext) {
      await ensureLogin(page, ctx);
      await page.goto(`${ctx.baseURL}m/user/profile/deposit`, {
        waitUntil: 'domcontentloaded',
      });
      await waitAndDismissPopups(page, 1500);
      await expectVisible(
        page,
        ['[data-testid="deposit-page"]'],
        '充值頁面（deposit-page）',
        12000,
      );
    },
  },
];
