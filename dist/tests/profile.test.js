"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.profileTests = void 0;
const runner_1 = require("../runner");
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
async function gotoProfile(page, ctx) {
    await (0, runner_1.gotoHome)(page, ctx);
    const entry = await (0, runner_1.firstVisible)(page, PROFILE_ENTRY_SELECTORS, 6000);
    if (!entry) {
        // 直接走 URL
        await page.goto(`${ctx.baseURL}m/user`, { waitUntil: 'domcontentloaded' });
        await (0, runner_1.waitAndDismissPopups)(page, 1500);
        return;
    }
    await page.locator(entry.selector).nth(entry.index).click();
    await (0, runner_1.waitAndDismissPopups)(page, 2000);
}
const PROFILE_ITEMS = [
    {
        id: 'profile.center',
        topic: '個人中心',
        checkPoint: '頁面正確',
        entry: [],
        expect: [':text-matches("個人中心|我的帳戶|Profile|Account", "i")', '[class*="userProfile"]'],
    },
    {
        id: 'profile.info',
        topic: '個人資料',
        checkPoint: '頁面正確',
        entry: [':text-matches("個人資料|Personal Info|個人信息", "i")'],
        expect: [':text-matches("暱稱|生日|Email|手機", "i")'],
        requiresLogin: true,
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
    },
    {
        id: 'profile.vip',
        topic: 'VIP',
        checkPoint: '正確開啟（VIP 頁面顯示）',
        entry: [':text-matches("VIP|VIP俱樂部|VIP Club", "i")'],
        expect: [':text-matches("VIP|等級|升級|Reward", "i")', '[class*="vipClub"]'],
        requiresLogin: true,
    },
    {
        id: 'profile.invite',
        topic: '邀請好友',
        checkPoint: '正確開啟',
        entry: [':text-matches("邀請好友|Invite|聯盟|Affiliates", "i")'],
        expect: [':text-matches("邀請|連結|分享|invite|share", "i")'],
        requiresLogin: true,
    },
    {
        id: 'profile.task',
        topic: '任務中心',
        checkPoint: '頁面正確',
        entry: [':text-matches("任務中心|Task Center|任務", "i")'],
        expect: [':text-matches("任務|Task|每日|Daily", "i")', '[class*="task"]'],
        requiresLogin: true,
    },
    {
        id: 'profile.bet-record',
        topic: '投注記錄',
        checkPoint: '頁面正確',
        entry: [':text-matches("投注記錄|Betting Record|下注紀錄", "i")'],
        expect: [':text-matches("投注|Bet|金額|時間", "i")'],
        requiresLogin: true,
    },
    {
        id: 'profile.transactions',
        topic: '資金明細',
        checkPoint: '頁面正確',
        entry: [':text-matches("資金明細|交易記錄|Transaction", "i")'],
        expect: [':text-matches("金額|交易|時間|類型", "i")'],
        requiresLogin: true,
    },
    {
        id: 'profile.points-mall',
        topic: '積分商城',
        checkPoint: '頁面正確',
        entry: [':text-matches("積分商城|Points Mall|商城", "i")'],
        expect: [':text-matches("積分|Points|兌換|Redeem", "i")'],
        requiresLogin: true,
    },
    {
        id: 'profile.coupons',
        topic: '我的優惠券',
        checkPoint: '頁面正確',
        entry: [':text-matches("我的優惠券|優惠券|Coupon", "i")'],
        expect: [':text-matches("優惠券|Coupon|未使用|Used", "i")'],
        requiresLogin: true,
    },
    {
        id: 'profile.promotion',
        topic: '優惠頁面',
        checkPoint: '頁面正確',
        entry: [':text-matches("優惠|Promotion|活動", "i")'],
        expect: [':text-matches("優惠|活動|Promotion", "i")'],
    },
    {
        id: 'profile.reward',
        topic: '獎勵頁面',
        checkPoint: '頁面正確',
        entry: [':text-matches("獎勵|Reward Center|奖励", "i")'],
        expect: [':text-matches("獎勵|Reward|領取", "i")'],
    },
    {
        id: 'profile.redeem',
        topic: '兌換碼',
        checkPoint: '頁面正確',
        entry: [':text-matches("兌換碼|兑换码|Redeem Code", "i")'],
        expect: [':text-matches("兌換|Redeem", "i")', 'input[placeholder*="兌換" i]'],
        requiresLogin: true,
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
    },
    {
        id: 'profile.security',
        topic: '帳號安全',
        checkPoint: '頁面正確',
        entry: [':text-matches("帳號安全|Account Security|安全", "i")'],
        expect: [':text-matches("密碼|手機|Email|Security|綁定", "i")'],
        requiresLogin: true,
    },
    {
        id: 'profile.self-restriction',
        topic: '自我限制',
        checkPoint: '頁面正確',
        entry: [':text-matches("自我限制|Self.?Restriction|自我約束", "i")'],
        expect: [':text-matches("限制|限額|Restriction|限制日|Period", "i")'],
        requiresLogin: true,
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
    },
    {
        id: 'profile.logout',
        topic: '退出登錄',
        checkPoint: '正確退出',
        entry: [':text-matches("退出登錄|登出|Logout|Sign out", "i")'],
        expect: [
            ':text-matches("登入|Login", "i")',
        ],
        requiresLogin: true,
    },
];
exports.profileTests = PROFILE_ITEMS.map((item) => ({
    id: item.id,
    category: '個人中心',
    topic: item.topic,
    checkPoint: item.checkPoint,
    requiresLogin: item.requiresLogin,
    async run(page, ctx) {
        await gotoProfile(page, ctx);
        // 部分項目需先點擊入口
        if (item.entry.length) {
            const entry = await (0, runner_1.firstVisible)(page, item.entry, 5000);
            if (!entry) {
                throw new Error(`個人中心找不到「${item.topic}」入口`);
            }
            ctx.log(`點擊入口：${entry.selector}`);
            await page.locator(entry.selector).nth(entry.index).click();
            await (0, runner_1.waitAndDismissPopups)(page, 2000);
        }
        await (0, runner_1.expectVisible)(page, item.expect, `${item.topic}頁面內容`, 8000);
    },
}));
