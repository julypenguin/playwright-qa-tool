import { Page } from 'playwright';
import {
  TestCase,
  TestContext,
  gotoHome,
  waitAndDismissPopups,
  firstVisible,
  expectVisible,
  ensureLogin,
  clearOverlays,
  SkipTest,
} from '../runner';

/**
 * requiresLogin 頁面共用流程：先確保登入 → 直接導到目標路由（較不受彈窗 / 入口 gating
 * 影響）→ 關彈窗 → 驗證 page-root data-testid（保留文字 fallback）。
 */
async function gotoAndExpect(
  page: Page,
  ctx: TestContext,
  route: string,
  selectors: string[],
  description: string,
): Promise<void> {
  await ensureLogin(page, ctx);
  await page.goto(`${ctx.baseURL}${route}`, { waitUntil: 'domcontentloaded' });
  await waitAndDismissPopups(page, 1500);
  await expectVisible(page, selectors, description, 10000);
}

// =====================================================================
// 個人中心區塊（PDF 第二頁）
// 大多數案例需登入；未提供 QA_USERNAME / QA_PASSWORD 時會自動 skip。
// =====================================================================

const PROFILE_ENTRY_SELECTORS = [
  '[class*="BottomNav"] :text-matches("個人|我的|Account", "i")',
  '.foot-nav :text-matches("個人|我的|Account", "i")',
  'a[href*="user"][href*="profile"]',
  'a[href*="m/user"]',
];

async function gotoProfile(page: Page, ctx: TestContext): Promise<void> {
  await gotoHome(page, ctx);
  const entry = await firstVisible(page, PROFILE_ENTRY_SELECTORS, 6000);
  if (!entry) {
    // 直接走 URL
    await page.goto(`${ctx.baseURL}m/user`, { waitUntil: 'domcontentloaded' });
    await waitAndDismissPopups(page, 1500);
    return;
  }
  await page.locator(entry.selector).nth(entry.index).click();
  await waitAndDismissPopups(page, 2000);
}

interface ProfileItem {
  id: string;
  topic: string;
  checkPoint: string;
  /** 點擊後該頁應出現的特徵 */
  expect: string[];
  /** 點擊入口的 selector 候選 */
  entry: string[];
  requiresLogin?: boolean;
  /** 自訂流程（覆寫預設 gotoProfile + entry + expectVisible） */
  run?: (page: Page, ctx: TestContext) => Promise<void>;
}

const PROFILE_ITEMS: ProfileItem[] = [
  {
    id: 'profile.center',
    topic: '個人中心',
    checkPoint: '頁面正確',
    entry: [],
    expect: [':text-matches("個人中心|我的帳戶|Profile|Account", "i")', '[class*="userProfile"]'],
    // 訪客導 /m/user，驗證未登入個人中心頂部 header。
    // 來源：ok-web/src/pages/Personal-Center/Personal-Profile/mobile/
    //       UnLoginProfile/UnLoginHeader.tsx → 最外層 .top div 加 data-testid="profile-center-header"
    async run(page: Page, ctx: TestContext) {
      await page.goto(`${ctx.baseURL}m/user`, { waitUntil: 'domcontentloaded' });
      await waitAndDismissPopups(page, 1500);
      await expectVisible(
        page,
        [
          '[data-testid="profile-center-header"]',
          '[class*="userProfile"]',
          ':text-matches("個人中心|我的帳戶|Profile|Account", "i")',
        ],
        '個人中心頁面內容',
        8000,
      );
    },
  },
  {
    id: 'profile.info',
    topic: '個人資料',
    checkPoint: '頁面正確',
    // 入口：個人中心頂部 TopInfo 右側的箭頭 icon
    //   來源：ok-web/src/pages/Personal-Center/Personal-Profile/mobile/
    //         PersonalCenterHeader/TopInfo/index.tsx:232
    //   <div class={styles.iconArrow} onClick={handleNavigation}>
    //     <OKImage src="leftSidebar_arrow_right.png" />
    //   </div>
    //   handleNavigation → navigate("/m/user/profile")
    entry: [
      '[class*="iconArrow"]:has(img[src*="leftSidebar_arrow_right"])',
      'img[src*="leftSidebar_arrow_right"]',
      '[class*="iconArrow"]',
    ],
    // 進到 /m/user/profile 後應該看到使用者資料欄位
    expect: [
      ':text-matches("暱稱|姓名|生日|Email|手機|Nickname|Birthday|Phone", "i")',
      '[class*="profileForm"]',
      '[class*="userInfo"]',
    ],
    requiresLogin: true,
    // page-root: MobileProFile/index.tsx → data-testid="profile-info-page"
    async run(page: Page, ctx: TestContext) {
      await gotoAndExpect(
        page,
        ctx,
        'm/user/profile',
        [
          '[data-testid="profile-info-page"]',
          ':text-matches("暱稱|姓名|生日|Email|手機|Nickname|Birthday|Phone", "i")',
          '[class*="userInfo"]',
        ],
        '個人資料頁面內容',
      );
    },
  },
  {
    id: 'profile.deposit',
    topic: '充值',
    checkPoint: '可成功充值（充值頁面正常顯示）',
    entry: [':text-matches("充值|Deposit", "i")'],
    expect: [
      ':text-matches("充值方式|存款金額|Deposit Amount|金額", "i")',
      '[class*="deposit"] input',
    ],
    requiresLogin: true,
    // page-root: User/Deposit/index.tsx → data-testid="deposit-page"
    async run(page: Page, ctx: TestContext) {
      await gotoAndExpect(
        page,
        ctx,
        'm/user/profile/deposit',
        [
          '[data-testid="deposit-page"]',
          ':text-matches("充值方式|存款金額|Deposit Amount|金額", "i")',
        ],
        '充值頁面內容',
      );
    },
  },
  {
    id: 'profile.withdraw',
    topic: '提款',
    checkPoint: '可成功提款（提款頁面正常顯示）',
    entry: [':text-matches("提款|Withdraw|提現", "i")'],
    expect: [
      ':text-matches("提款金額|可提款|提款銀行|Withdraw", "i")',
      '[class*="withdraw"] input',
    ],
    requiresLogin: true,
    // page-root: User/Withdraw/index.tsx → data-testid="withdraw-page"
    async run(page: Page, ctx: TestContext) {
      await gotoAndExpect(
        page,
        ctx,
        'm/user/profile/withdraw',
        [
          '[data-testid="withdraw-page"]',
          ':text-matches("提款金額|可提款|提款銀行|Withdraw", "i")',
        ],
        '提款頁面內容',
      );
    },
  },
  {
    id: 'profile.vip',
    topic: 'VIP',
    checkPoint: '正確開啟（VIP 頁面顯示）',
    entry: [':text-matches("VIP|VIP俱樂部|VIP Club", "i")'],
    expect: [':text-matches("VIP|等級|升級|Reward", "i")', '[class*="vipClub"]'],
    requiresLogin: true,
    // page-root: Other/VIP-Club/index.tsx → data-testid="vip-club-page"
    async run(page: Page, ctx: TestContext) {
      await gotoAndExpect(
        page,
        ctx,
        'm/user/vip-club',
        [
          '[data-testid="vip-club-page"]',
          '[class*="vipClub"]',
          ':text-matches("VIP|等級|升級|Reward", "i")',
        ],
        'VIP 頁面內容',
      );
    },
  },
  {
    id: 'profile.invite',
    topic: '邀請好友',
    checkPoint: '正確開啟',
    entry: [':text-matches("邀請好友|Invite|聯盟|Affiliates", "i")'],
    expect: [':text-matches("邀請|連結|分享|invite|share", "i")'],
    requiresLogin: true,
    // page-root: 2inviteFriends/index.tsx → data-testid="invite-friends-page"。
    // 由後台 config.newInviteUserActivitySwitch 控制入口顯示；直接導頁，若該活動關閉導頁可能被導開 → SkipTest。
    async run(page: Page, ctx: TestContext) {
      await ensureLogin(page, ctx);
      await page.goto(`${ctx.baseURL}m/2invite-friends`, { waitUntil: 'domcontentloaded' });
      await waitAndDismissPopups(page, 1500);
      const found = await firstVisible(
        page,
        [
          '[data-testid="invite-friends-page"]',
          '.invite-friends-container',
          ':text-matches("邀請|連結|分享|invite|share", "i")',
        ],
        8000,
      );
      if (!found) {
        if (!/2invite-friends/.test(page.url())) {
          throw new SkipTest('邀請好友活動可能由後台關閉（newInviteUserActivitySwitch），導頁被導離');
        }
        throw new Error('找不到「邀請好友頁面內容」');
      }
    },
  },
  {
    id: 'profile.task',
    topic: '任務中心',
    checkPoint: '頁面正確',
    entry: [':text-matches("任務中心|Task Center|任務", "i")'],
    expect: [':text-matches("任務|Task|每日|Daily", "i")', '[class*="task"]'],
    requiresLogin: true,
    // 任務中心已改跳獎勵中心；導 m/reward-center 驗 reward-center-page（上一輪已加）。
    async run(page: Page, ctx: TestContext) {
      await gotoAndExpect(
        page,
        ctx,
        'm/reward-center',
        [
          '[data-testid="reward-center-page"]',
          ':text-matches("任務|Task|獎勵|Reward|領取", "i")',
        ],
        '任務 / 獎勵中心頁面內容',
      );
    },
  },
  {
    id: 'profile.bet-record',
    topic: '投注記錄',
    checkPoint: '頁面正確',
    entry: [':text-matches("投注記錄|Betting Record|下注紀錄", "i")'],
    expect: [':text-matches("投注|Bet|金額|時間", "i")'],
    requiresLogin: true,
    // page-root: M/MyBetsSlip/index.tsx → data-testid="betting-record-page"
    async run(page: Page, ctx: TestContext) {
      await gotoAndExpect(
        page,
        ctx,
        'm/user/betting-record',
        [
          '[data-testid="betting-record-page"]',
          ':text-matches("投注|Bet|金額|時間", "i")',
        ],
        '投注記錄頁面內容',
      );
    },
  },
  {
    id: 'profile.transactions',
    topic: '資金明細',
    checkPoint: '頁面正確',
    // 入口：個人中心 MenuItem 列表裡 name="Fund Details" 那格
    //   來源：ok-web/src/pages/Personal-Center/Personal-Profile/mobile/
    //         PersonalCenterHeader/MenuItem/MenuItemContent.tsx:69
    //   <div class={styles.menuItem} onClick={...goLink(item)}>
    //     <div class={styles.contentWrapper}>
    //       <div class={styles.icon}><OKImage src="Personal-Center_menu_2.png" /></div>
    //       <div class={styles.name}>Fund Details</div>   ← B413
    //     </div>
    //   </div>
    //   點擊後 navigate("/user/transfer-record")
    // 注意：[class*="menuItem"] 會同時命中外層的 menuItemWrapper（因為它含有
    // "menuItem" 子字串）；點到 wrapper 的中心點會落在錯誤的 item 上。
    // 解法：用 contentWrapper 為主、輔以 :not([class*="Wrapper"]) 排除外層。
    entry: [
      '[class*="contentWrapper"]:text-matches("fund\\s+details", "i")',
      '[class*="menuItem"]:not([class*="Wrapper"]):text-matches("fund\\s+details", "i")',
      '[class*="name"]:text-matches("^\\s*fund\\s+details\\s*$", "i")',
    ],
    expect: [
      ':text-matches("Transfer|Amount|Type|Time|金額|時間|類型|交易", "i")',
      '[class*="transferRecord"]',
      '[class*="recordList"]',
    ],
    requiresLogin: true,
    // page-root: BalanceRecord/index.tsx → data-testid="transfer-record-page"
    async run(page: Page, ctx: TestContext) {
      await gotoAndExpect(
        page,
        ctx,
        'm/user/transfer-record',
        [
          '[data-testid="transfer-record-page"]',
          ':text-matches("Transfer|Amount|Type|Time|金額|時間|類型|交易", "i")',
        ],
        '資金明細頁面內容',
      );
    },
  },
  {
    id: 'profile.points-mall',
    topic: '積分商城',
    checkPoint: '頁面正確',
    entry: [':text-matches("積分商城|Points Mall|商城", "i")'],
    expect: [':text-matches("積分|Points|兌換|Redeem", "i")'],
    requiresLogin: true,
    // page-root: User/PointsMall/index.tsx → data-testid="points-mall-page"。
    // 由後台 config.pointSystemOpen 控制；關閉時導頁可能被導離 → SkipTest。
    async run(page: Page, ctx: TestContext) {
      await ensureLogin(page, ctx);
      await page.goto(`${ctx.baseURL}m/user/okbet-points-mall`, { waitUntil: 'domcontentloaded' });
      await waitAndDismissPopups(page, 1500);
      const found = await firstVisible(
        page,
        [
          '[data-testid="points-mall-page"]',
          ':text-matches("積分|Points|兌換|Redeem", "i")',
        ],
        8000,
      );
      if (!found) {
        if (!/okbet-points-mall/.test(page.url())) {
          throw new SkipTest('積分商城可能由後台關閉（pointSystemOpen），導頁被導離');
        }
        throw new Error('找不到「積分商城頁面內容」');
      }
    },
  },
  {
    id: 'profile.coupons',
    topic: '我的優惠券',
    checkPoint: '頁面正確',
    // 入口：個人中心 MenuItem，i18n P635="My voucher"。
    // 畫面可能用 text-transform:capitalize 顯示為「My Voucher」；DOM 仍是小寫，
    // 但保險起見用 text-matches + i flag 做大小寫不敏感比對。
    entry: [
      '[class*="contentWrapper"]:text-matches("my voucher", "i")',
      '[class*="menuItem"]:not([class*="Wrapper"]):text-matches("my voucher", "i")',
      '[class*="name"]:text-matches("^\\s*my voucher\\s*$", "i")',
    ],
    expect: [
      ':text-matches("Voucher|Coupon|Unused|Used|Expired|優惠券|未使用", "i")',
      '[class*="voucher"]',
      '[class*="coupon"]',
    ],
    requiresLogin: true,
    // page-root: Coupons/index.tsx → data-testid="coupons-page"。
    // 由後台 config.couponSystemOpen / freeSpin 控制；關閉時導頁可能被導離 → SkipTest。
    async run(page: Page, ctx: TestContext) {
      await ensureLogin(page, ctx);
      await page.goto(`${ctx.baseURL}m/user/coupon`, { waitUntil: 'domcontentloaded' });
      await waitAndDismissPopups(page, 1500);
      const found = await firstVisible(
        page,
        [
          '[data-testid="coupons-page"]',
          ':text-matches("Voucher|Coupon|Unused|Used|Expired|優惠券|未使用", "i")',
        ],
        8000,
      );
      if (!found) {
        if (!/coupon/.test(page.url())) {
          throw new SkipTest('優惠券可能由後台關閉（couponSystemOpen / freeSpin），導頁被導離');
        }
        throw new Error('找不到「我的優惠券頁面內容」');
      }
    },
  },
  {
    id: 'profile.promotion',
    topic: '優惠頁面',
    checkPoint: '頁面正確',
    entry: [':text-matches("優惠|Promotion|活動", "i")'],
    expect: [':text-matches("優惠|活動|Promotion", "i")'],
    // 優惠頁面已併入獎勵中心；導 /m/reward-center 驗證 Promotion 標題欄。
    // 來源：ok-web/src/pages/Activities/index.tsx → .activityProTitle 加
    //       data-testid="reward-promotion-title"
    async run(page: Page, ctx: TestContext) {
      await page.goto(`${ctx.baseURL}m/reward-center`, { waitUntil: 'domcontentloaded' });
      await waitAndDismissPopups(page, 1500);
      await expectVisible(
        page,
        [
          '[data-testid="reward-promotion-title"]',
          ':text-matches("優惠|活動|Promotion", "i")',
        ],
        '優惠頁面內容',
        8000,
      );
    },
  },
  {
    id: 'profile.reward',
    topic: '獎勵頁面',
    checkPoint: '頁面正確',
    entry: [':text-matches("獎勵|Reward Center|奖励", "i")'],
    expect: [':text-matches("獎勵|Reward|領取", "i")'],
    // 導 /m/reward-center 驗證獎勵中心根容器。
    // 來源：ok-web/src/pages/RewardCenter/index.tsx → .rewardCenter 加
    //       data-testid="reward-center-page"
    async run(page: Page, ctx: TestContext) {
      await page.goto(`${ctx.baseURL}m/reward-center`, { waitUntil: 'domcontentloaded' });
      await waitAndDismissPopups(page, 1500);
      await expectVisible(
        page,
        [
          '[data-testid="reward-center-page"]',
          ':text-matches("獎勵|Reward|領取", "i")',
        ],
        '獎勵頁面內容',
        8000,
      );
    },
  },
  {
    id: 'profile.redeem',
    topic: '兌換碼',
    checkPoint: '頁面正確',
    // 入口：個人中心 MenuItem，name="Redeem"（大小寫不敏感）
    entry: [
      '[class*="contentWrapper"]:text-matches("^\\s*redeem\\s*$", "i")',
      '[class*="menuItem"]:not([class*="Wrapper"]):text-matches("^\\s*redeem\\s*$", "i")',
      '[class*="name"]:text-matches("^\\s*redeem\\s*$", "i")',
    ],
    expect: [
      ':text-matches("Redeem|Code|兌換", "i")',
      'input[placeholder*="code" i]',
      'input[placeholder*="兌換" i]',
    ],
    requiresLogin: true,
    // page-root: User/Redeem/index.tsx → data-testid="redeem-page"
    async run(page: Page, ctx: TestContext) {
      await gotoAndExpect(
        page,
        ctx,
        'm/user/redeem',
        [
          '[data-testid="redeem-page"]',
          ':text-matches("Redeem|Code|兌換", "i")',
        ],
        '兌換碼頁面內容',
      );
    },
  },
  {
    id: 'profile.recent',
    topic: '最近玩過',
    checkPoint: '頁面正確',
    entry: [':text-matches("最近玩過|Recently|最近", "i")'],
    expect: [
      ':text-matches("最近玩過|Recently|尚無紀錄|empty", "i")',
      '[class*="recent"] [class*="game"]',
    ],
    requiresLogin: true,
    // page-root: ThirdPartyGameRecentlyPlay/index.tsx → data-testid="recently-play-page"
    async run(page: Page, ctx: TestContext) {
      await gotoAndExpect(
        page,
        ctx,
        'm/third-party-game-recently',
        [
          '[data-testid="recently-play-page"]',
          ':text-matches("最近玩過|Recently|尚無紀錄|empty", "i")',
        ],
        '最近玩過頁面內容',
      );
    },
  },
  {
    id: 'profile.favorite',
    topic: '收藏',
    checkPoint: '頁面正確（含新增 / 取消收藏功能）',
    entry: [':text-matches("收藏|Favorite", "i")'],
    expect: [
      ':text-matches("收藏|尚未收藏|Favorite|Empty", "i")',
      '[class*="favorite"]',
    ],
    requiresLogin: true,
    // page-root: Favorite/index.tsx → data-testid="favorite-page"。
    // 限制：checkPoint 含「新增 / 取消收藏」需真實遊戲資料，headless 僅驗頁面載入，
    // 新增 / 取消收藏部分不在此自動化（不視為 fail）。
    async run(page: Page, ctx: TestContext) {
      await gotoAndExpect(
        page,
        ctx,
        'm/favorite',
        [
          '[data-testid="favorite-page"]',
          ':text-matches("收藏|尚未收藏|Favorite|Empty", "i")',
        ],
        '收藏頁面內容',
      );
      ctx.log('限制：新增 / 取消收藏需真實遊戲資料，本次僅驗頁面載入。');
    },
  },
  {
    id: 'profile.security',
    topic: '帳號安全',
    checkPoint: '頁面正確',
    entry: [':text-matches("帳號安全|Account Security|安全", "i")'],
    expect: [':text-matches("密碼|手機|Email|Security|綁定", "i")'],
    requiresLogin: true,
    // page-root: Account-Security/mobile/index.tsx → data-testid="account-security-page"
    async run(page: Page, ctx: TestContext) {
      await gotoAndExpect(
        page,
        ctx,
        'm/user/security',
        [
          '[data-testid="account-security-page"]',
          ':text-matches("密碼|手機|Email|Security|綁定", "i")',
        ],
        '帳號安全頁面內容',
      );
    },
  },
  {
    id: 'profile.self-restriction',
    topic: '自我限制',
    checkPoint: '頁面正確',
    // 入口：個人中心 MenuItem，name="Self-Limitation"（大小寫不敏感）
    entry: [
      '[class*="contentWrapper"]:text-matches("self-limitation", "i")',
      '[class*="menuItem"]:not([class*="Wrapper"]):text-matches("self-limitation", "i")',
      '[class*="name"]:text-matches("^\\s*self-limitation\\s*$", "i")',
    ],
    expect: [
      ':text-matches("Self.?Limitation|Period|Limit|限制|限額", "i")',
      '[class*="selfLimitation"]',
      '[class*="restriction"]',
    ],
    requiresLogin: true,
    // 註：SelfExclusion 是被 router lazy 直接當頁面載入的共用元件，無 MobileProFile 內掛載點，
    // 依鐵則「勿改共用元件定義」未加 page-root testid，改用文字 / class fallback 驗證。
    // 由後台 config.selfRestraintVerified 控制；關閉時導頁可能被導離 → SkipTest。
    async run(page: Page, ctx: TestContext) {
      await ensureLogin(page, ctx);
      await page.goto(`${ctx.baseURL}m/user/self-limitation`, { waitUntil: 'domcontentloaded' });
      await waitAndDismissPopups(page, 1500);
      const found = await firstVisible(
        page,
        [
          ':text-matches("Self.?Limitation|Period|Limit|限制|限額", "i")',
          '[class*="selfLimitation"]',
          '[class*="restriction"]',
        ],
        8000,
      );
      if (!found) {
        if (!/self-limitation/.test(page.url())) {
          throw new SkipTest('自我限制可能由後台關閉（selfRestraintVerified），導頁被導離');
        }
        throw new Error('找不到「自我限制頁面內容」');
      }
    },
  },
  {
    id: 'profile.language',
    topic: '語言切換',
    checkPoint: '正確切換語言',
    entry: [':text-matches("語言|Language|繁體|English", "i")'],
    expect: [
      ':text-matches("English|繁體|简体|ภาษาไทย|Tiếng Việt", "i")',
      '[class*="languageSelector"]',
    ],
    // 語言切換移到 Header 側邊欄；導有 Header 的頁面 → 點 header-sidebar-toggle 展開側邊欄 →
    // 驗證側邊欄的語言選擇器（sidebar-language-selector 由 sidebar agent 在 LanguageSelector 加）。
    async run(page: Page, ctx: TestContext) {
      await page.goto(`${ctx.baseURL}m/reward-center`, { waitUntil: 'domcontentloaded' });
      await waitAndDismissPopups(page, 1500);
      const toggle = await firstVisible(
        page,
        ['[data-testid="header-sidebar-toggle"]', '[class*="iconComTopSide"]'],
        6000,
      );
      if (!toggle) {
        throw new Error('找不到 Header 側邊欄觸發鈕');
      }
      await page.locator(toggle.selector).nth(toggle.index).click();
      await waitAndDismissPopups(page, 1500);
      await expectVisible(
        page,
        [
          '[data-testid="sidebar-language-selector"]',
          '[class*="languageSelector"]',
          ':text-matches("English|繁體|简体|ภาษาไทย|Tiếng Việt", "i")',
        ],
        '語言切換內容',
        8000,
      );
    },
  },
  {
    id: 'profile.theme',
    topic: '日夜間模式',
    checkPoint: '正確切換模式',
    entry: [':text-matches("夜間|日夜|Theme|Dark|Light", "i")'],
    expect: [
      'input[type="checkbox"][class*="switch" i]',
      '[role="switch"]',
      '[class*="OKSwitch"]',
    ],
    // 主題切換移到 Header 側邊欄；導有 Header 的頁面 → 點 header-sidebar-toggle 展開側邊欄 →
    // 點主題切換開關(sidebar-theme-switch) → 驗證 <html data-theme> 由 light 變 dark。
    // 來源：ok-web/src/layout/LeftSidebar/Dashboard/index.tsx → OKSwitch 外包
    //       <span data-testid="sidebar-theme-switch">
    async run(page: Page, ctx: TestContext) {
      await page.goto(`${ctx.baseURL}m/reward-center`, { waitUntil: 'domcontentloaded' });
      await waitAndDismissPopups(page, 1500);
      const toggle = await firstVisible(
        page,
        ['[data-testid="header-sidebar-toggle"]', '[class*="iconComTopSide"]'],
        6000,
      );
      if (!toggle) {
        throw new Error('找不到 Header 側邊欄觸發鈕');
      }
      await page.locator(toggle.selector).nth(toggle.index).click();
      await waitAndDismissPopups(page, 1500);
      const sw = await firstVisible(
        page,
        ['[data-testid="sidebar-theme-switch"]', '[role="switch"]', '[class*="OKSwitch"]'],
        8000,
      );
      if (!sw) {
        throw new Error('找不到主題切換開關');
      }
      const themeBefore = await page.evaluate(
        () =>
          document.documentElement.getAttribute('data-theme') ||
          document.documentElement.className,
      );
      await page.locator(sw.selector).nth(sw.index).click();
      await page.waitForTimeout(1200);
      const themeAfter = await page.evaluate(
        () =>
          document.documentElement.getAttribute('data-theme') ||
          document.documentElement.className,
      );
      if (themeBefore === themeAfter) {
        throw new Error(`主題未切換（前後皆為 ${themeBefore}）`);
      }
      ctx.log(`主題切換：${themeBefore} → ${themeAfter}`);
    },
  },
  {
    id: 'profile.logout',
    topic: '退出登錄',
    checkPoint: '正確退出',
    // 入口：個人中心 MenuItem，name="Log Out"（容許 "logout" / "log out" 各種大小寫變體）
    entry: [
      '[class*="contentWrapper"]:text-matches("^\\s*log\\s*out\\s*$", "i")',
      '[class*="menuItem"]:not([class*="Wrapper"]):text-matches("^\\s*log\\s*out\\s*$", "i")',
      '[class*="name"]:text-matches("^\\s*log\\s*out\\s*$", "i")',
    ],
    // 退出後應回到 guest 狀態：FloatLoginBar 重新顯示「登入」按鈕
    expect: [
      'button[class*="loginBtn"]',
      ':text-matches("Login|登入", "i")',
    ],
    requiresLogin: true,
    // 登出按鈕：mobile/index.tsx → data-testid="profile-logout-button"。
    // 此測試會登出，但其他測試 run() 開頭都會 ensureLogin 重新登入，故順序無妨。
    async run(page: Page, ctx: TestContext) {
      await ensureLogin(page, ctx);
      await page.goto(`${ctx.baseURL}m/user`, { waitUntil: 'domcontentloaded' });
      await waitAndDismissPopups(page, 1500);
      // 登出按鈕在個人中心頁底部，需先捲入視窗，否則 clearOverlays 的可點判定（elementFromPoint）
      // 會因元素在視窗外而失敗。
      const logoutBtn = page.locator('[data-testid="profile-logout-button"]').first();
      if (!(await logoutBtn.count())) {
        throw new Error('找不到登出按鈕（profile-logout-button）');
      }
      await logoutBtn.scrollIntoViewIfNeeded().catch(() => undefined);
      const ok = await clearOverlays(page, '[data-testid="profile-logout-button"]', 8000);
      if (!ok) {
        throw new Error('找不到可點的登出按鈕（profile-logout-button）');
      }
      await logoutBtn.click();
      await waitAndDismissPopups(page, 1500);
      await expectVisible(
        page,
        [
          '[class*="loginBtn"]',
          ':text-matches("Login|登入", "i")',
        ],
        '登出後 guest 狀態（登入按鈕）',
        10000,
      );
    },
  },
];

export const profileTests: TestCase[] = PROFILE_ITEMS.map((item) => ({
  id: item.id,
  category: '個人中心',
  topic: item.topic,
  checkPoint: item.checkPoint,
  requiresLogin: item.requiresLogin,
  async run(page: Page, ctx: TestContext) {
    // 有自訂流程者直接走自訂流程
    if (item.run) {
      await item.run(page, ctx);
      return;
    }

    await gotoProfile(page, ctx);

    // 部分項目需先點擊入口
    if (item.entry.length) {
      const entry = await firstVisible(page, item.entry, 5000);
      if (!entry) {
        throw new Error(`個人中心找不到「${item.topic}」入口`);
      }
      ctx.log(`點擊入口：${entry.selector}`);
      await page.locator(entry.selector).nth(entry.index).click();
      await waitAndDismissPopups(page, 2000);
    }

    await expectVisible(page, item.expect, `${item.topic}頁面內容`, 8000);
  },
}));
