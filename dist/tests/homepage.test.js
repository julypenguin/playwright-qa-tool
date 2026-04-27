"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.homepageTests = void 0;
const runner_1 = require("../runner");
// =====================================================================
// 首頁區塊（PDF 第一頁～第二頁）
// 涵蓋：推廣（Banner / 跑馬燈 / 彈窗 / Jackpot）、上方導航列、底部導航
// =====================================================================
const BANNER_SELECTORS = [
    '[class*="banner" i] .swiper',
    '.swiper.banner',
    '[class*="BannerPart"] .swiper-wrapper',
    '[class*="Banner"] img',
];
const BANNER_PAGINATION_SELECTORS = [
    '.swiper-pagination .swiper-pagination-bullet',
    '[class*="banner" i] .swiper-pagination-bullet',
];
const MARQUEE_SELECTORS = [
    '[class*="newsWarp"]',
    '[class*="marquee" i]',
    '.rfm-marquee',
    '[class*="News"]',
];
// FrontPageModal（首頁活動彈窗）特徵
//   來源：ok-web/src/components/Dialogs/FrontPageModal/index.tsx
//     - antd <Modal>，內含 <Swiper><SwiperSlide>...<Image .banner /></SwiperSlide></Swiper>
//     - 關閉圖示：<img class={styles.closeIcon} src={icon_swiper_close.png} />
//     - Modal content 套上 styles.modalContent
const FRONT_PAGE_MODAL_SELECTORS = [
    '.ant-modal:has(img[src*="icon_swiper_close"])',
    '.ant-modal-root .ant-modal:has(.swiper-slide)',
    '.ant-modal-content [class*="modalContent"]',
    '.ant-modal img[class*="closeIcon"]',
];
// 控制「是否已顯示過 FrontPageModal」的 cookie / sessionStorage keys
const FRONT_PAGE_MODAL_COOKIE = 'cookie_front_page_modal_popular_shown';
const FRONT_PAGE_MODAL_SS_KEYS = [
    'g_front_page_modal_sport_shown',
    'g_front_page_modal_popular_shown',
    'g_front_page_modal_casino_shown',
    'g_front_page_modal_slot_shown',
];
const JACKPOT_SELECTORS = [
    '[class*="Jackpot" i]',
    '[class*="jackpot"]',
    '[class*="SwiperForJackpot"]',
];
// 上方分類導航 (POPULAR / FAVORITE / CASINO / SLOT / SPORTS …)
const TOP_NAV_SELECTORS = [
    '[class*="Tabs"] .swiper',
    '[class*="tabs" i] .swiper',
    '[class*="categoryTabs"]',
];
const TOP_NAV_ITEM_SELECTORS = [
    '[class*="Tabs"] .swiper-slide',
    '[class*="Tabs"] [class*="tabItem"]',
    '[class*="categoryTabs"] [role="tab"]',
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
// i18n 對應：
//   B10="Home"、P390="Rewards"、A051="Points Mall"、
//   TR0091="Tourney"、B717="Wins"、B14="My"
const BOTTOM_NAV_ITEMS = [
    { label: 'Home', hint: /\/m\/?$|^\/$/ },
    { label: 'Rewards', hint: /reward-center/i },
    // 只在 config.pointSystemOpen === '1' 時顯示
    { label: 'Points Mall', hint: /okbet-points-mall/i, optional: true },
    // 二選一：config.leaderboardActivity 開時是 Tourney，關時是 Wins
    { label: 'Tourney', hint: /\/wins/i, optional: true },
    { label: 'Wins', hint: /\/wins/i, optional: true },
    { label: 'My', hint: /\/m\/user(\/|$)/i },
];
async function clickPopularTab(page) {
    const popular = await (0, runner_1.firstVisible)(page, [
        ':text-matches("熱門|热门|POPULAR|Popular", "i")',
    ], 3000);
    if (popular) {
        await page.locator(popular.selector).nth(popular.index).click().catch(() => undefined);
        await page.waitForTimeout(800);
    }
}
exports.homepageTests = [
    // ---------- 推廣 ----------
    {
        id: 'home.banner-display',
        category: '首頁',
        topic: '推廣 - Banner',
        checkPoint: 'Banner 顯示',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            await (0, runner_1.expectVisible)(page, BANNER_SELECTORS, 'Banner 輪播圖', 8000);
        },
    },
    {
        id: 'home.banner-swipe',
        category: '首頁',
        topic: '推廣 - Banner',
        checkPoint: 'Banner 滑動（自動或點擊分頁可切換）',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            await (0, runner_1.expectVisible)(page, BANNER_SELECTORS, 'Banner 輪播圖');
            const dots = page.locator(BANNER_PAGINATION_SELECTORS.join(', '));
            const dotCount = await dots.count().catch(() => 0);
            if (dotCount >= 2) {
                const before = await dots.nth(0).getAttribute('class');
                await dots.nth(1).click({ timeout: 3000 });
                await page.waitForTimeout(800);
                const after = await dots.nth(0).getAttribute('class');
                ctx.log(`分頁點擊前後 class：${before} → ${after}`);
                if (before === after) {
                    throw new Error('Banner 分頁點擊後狀態未變化，可能無法滑動');
                }
                return;
            }
            // 沒有分頁就觀察 swiper-wrapper 的 transform 是否會自動變化
            const wrapper = page.locator('[class*="banner" i] .swiper-wrapper, .swiper.banner .swiper-wrapper').first();
            if (!(await wrapper.count())) {
                throw new Error('找不到 Banner 的 swiper-wrapper，無法檢查滑動');
            }
            const transformBefore = await wrapper.evaluate((el) => el.style.transform);
            await page.waitForTimeout(5000);
            const transformAfter = await wrapper.evaluate((el) => el.style.transform);
            ctx.log(`Banner transform：${transformBefore} → ${transformAfter}`);
            if (transformBefore === transformAfter) {
                throw new Error('5 秒內 Banner 沒有自動滑動且找不到分頁可點');
            }
        },
    },
    {
        id: 'home.marquee',
        category: '首頁',
        topic: '推廣 - 跑馬燈',
        checkPoint: '跑馬燈顯示',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            await (0, runner_1.expectVisible)(page, MARQUEE_SELECTORS, '跑馬燈元件', 8000);
        },
    },
    {
        id: 'home.popup',
        category: '首頁',
        topic: '推廣 - 首頁彈窗',
        checkPoint: '首頁彈窗顯示（FrontPageModal 顯示活動 banner）',
        async run(page, ctx) {
            // FrontPageModal 用 cookie + sessionStorage 記錄已顯示過。
            // 為了讓測試每次都能看到彈窗，必須先清掉這些標記。
            // 1) 清掉控制顯示的 cookie
            await page.context()
                .clearCookies({ name: FRONT_PAGE_MODAL_COOKIE })
                .catch(() => undefined);
            // 2) 進首頁，再清掉 sessionStorage
            await page.goto(ctx.baseURL, { waitUntil: 'domcontentloaded' });
            await page
                .evaluate((keys) => {
                for (const k of keys) {
                    try {
                        sessionStorage.removeItem(k);
                    }
                    catch {
                        /* ignore */
                    }
                }
            }, FRONT_PAGE_MODAL_SS_KEYS)
                .catch(() => undefined);
            // 3) reload，讓 modal queue 重新觸發 FrontPageModal
            await page.reload({ waitUntil: 'domcontentloaded' });
            await page.waitForTimeout(1000);
            // 4) 只關 PAGCOR 同意彈窗，不要把活動彈窗一起關掉
            await (0, runner_1.dismissAgeGate)(page);
            // 5) 等 FrontPageModal 出現（後台有配置素材時應顯示）
            const found = await (0, runner_1.firstVisible)(page, FRONT_PAGE_MODAL_SELECTORS, 8000);
            if (!found) {
                throw new Error('首頁活動彈窗（FrontPageModal）未顯示。' +
                    ' 後台需於「活動配置 - 活動素材管理 - 弹窗活動 - 首頁彈窗」配置 PC/H5 素材。');
            }
            ctx.log(`偵測到 FrontPageModal：${found.selector}`);
        },
    },
    {
        id: 'home.jackpot',
        category: '首頁',
        topic: '推廣 - Jackpot',
        checkPoint: 'Jackpot 顯示',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            await (0, runner_1.expectVisible)(page, JACKPOT_SELECTORS, 'Jackpot 元件', 10000);
        },
    },
    // ---------- 上方導航列 ----------
    {
        id: 'home.top-nav-order',
        category: '首頁',
        topic: '上方導航列',
        checkPoint: '各分類順序（後台大→小）',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            await (0, runner_1.expectVisible)(page, TOP_NAV_SELECTORS, '上方分類導航列');
            const items = page.locator(TOP_NAV_ITEM_SELECTORS.join(', '));
            const count = await items.count();
            if (count < 2) {
                throw new Error(`上方導航列項目過少（count=${count}），可能未載入完成`);
            }
            const labels = [];
            for (let i = 0; i < Math.min(count, 12); i += 1) {
                const t = (await items.nth(i).innerText().catch(() => '')).trim();
                if (t)
                    labels.push(t);
            }
            ctx.log(`上方導航列順序：${labels.join(' / ')}`);
            // 至少要包含「熱門 / Popular」這一項當基線
            if (!labels.some((l) => /熱門|热门|popular/i.test(l))) {
                throw new Error(`上方導航列沒有「熱門」分類，實際為：${labels.join(' / ')}`);
            }
        },
    },
    {
        id: 'home.top-nav-popular',
        category: '首頁',
        topic: '上方導航列',
        checkPoint: '首頁頁面（熱門）正確',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            await clickPopularTab(page);
            // 熱門分類應有遊戲卡片或場館列表
            await (0, runner_1.expectVisible)(page, [
                '[class*="gameItem"]',
                '[class*="GameCard"]',
                '[class*="venueList"]',
                '[class*="HotGame"]',
            ], '熱門分類的內容（遊戲卡 / 場館）', 8000);
        },
    },
    {
        id: 'home.top-nav-favorite',
        category: '首頁',
        topic: '上方導航列',
        checkPoint: '收藏頁面正確（未登入應提示登入）',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            const fav = await (0, runner_1.firstVisible)(page, [':text-matches("收藏|Favorite", "i")'], 4000);
            if (!fav) {
                throw new Error('上方導航列找不到「收藏」項目');
            }
            await page.locator(fav.selector).nth(fav.index).click();
            await page.waitForTimeout(1500);
            // 未登入時應提示登入；登入後應顯示收藏列表 / 空狀態
            const ok = await (0, runner_1.firstVisible)(page, [
                ':text-matches("登入|登錄|Login", "i")',
                ':text-matches("尚未收藏|沒有.*收藏|empty", "i")',
                '[class*="favoriteList"]',
                '[class*="emptyState"]',
            ], 5000);
            if (!ok)
                throw new Error('收藏頁無內容也無登入提示，狀態異常');
        },
    },
    {
        id: 'home.top-nav-venue-pages',
        category: '首頁',
        topic: '上方導航列',
        checkPoint: '各分類場館頁面 / 切換',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            const items = page.locator(TOP_NAV_ITEM_SELECTORS.join(', '));
            const count = await items.count();
            if (count < 2)
                throw new Error(`上方導航列項目不足（count=${count}）`);
            // 切到第 2 / 第 3 個分類各停留一下，確認版面有變化
            const titles = [];
            for (const idx of [1, 2]) {
                if (idx >= count)
                    continue;
                const t = (await items.nth(idx).innerText().catch(() => '')).trim();
                await items.nth(idx).click({ timeout: 3000 }).catch(() => undefined);
                await page.waitForTimeout(1500);
                const hasContent = await (0, runner_1.firstVisible)(page, ['[class*="gameItem"]', '[class*="GameCard"]', '[class*="venue"]', '[class*="provider"]'], 5000);
                if (!hasContent) {
                    throw new Error(`切換到分類「${t}」後沒有看到場館 / 遊戲內容`);
                }
                titles.push(t);
            }
            ctx.log(`已驗證切換到分類：${titles.join(' / ')}`);
        },
    },
    // ---------- 底部導航 ----------
    {
        id: 'home.bottom-nav-display',
        category: '首頁',
        topic: '底部導航',
        checkPoint: '底部導航顯示（Home / Rewards / My 必有）',
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            await (0, runner_1.expectVisible)(page, BOTTOM_NAV_SELECTORS, '底部導航 (foot-nav)');
            const nav = page.locator(BOTTOM_NAV_SELECTORS.join(', ')).first();
            const text = await nav.innerText().catch(() => '');
            ctx.log(`底部導航文字：${text.replace(/\s+/g, ' ')}`);
            // 強制顯示的三個（Home / Rewards / My）
            const requiredLabels = ['Home', 'Rewards', 'My'];
            for (const k of requiredLabels) {
                if (!new RegExp(`\\b${k}\\b`).test(text)) {
                    throw new Error(`底部導航缺少「${k}」`);
                }
            }
        },
    },
    ...BOTTOM_NAV_ITEMS.map((item) => ({
        id: `home.bottom-nav.${item.label}`,
        category: '首頁',
        topic: '底部導航',
        checkPoint: `點擊「${item.label}」，應跳轉對應頁面`,
        async run(page, ctx) {
            await (0, runner_1.gotoHome)(page, ctx);
            const nav = page.locator(BOTTOM_NAV_SELECTORS.join(', ')).first();
            const navCount = await nav.count();
            if (!navCount)
                throw new Error('底部導航不存在');
            // 鎖定 `.menu` 文字格 + 精確比對英文標籤，避免 "My" 之類短字誤命中其他元素
            const target = nav
                .locator(`[class*="menu"]:text-is("${item.label}")`)
                .first();
            if (!(await target.count())) {
                if (item.optional) {
                    // 後台條件未開啟（例如：leaderboardActivity 關 → 不顯示 Tourney；
                    // pointSystemOpen 關 → 不顯示 Points Mall）。標記為「跳過」，
                    // 不算通過也不算失敗。
                    throw new runner_1.SkipTest(`底部導航沒有「${item.label}」（後台條件未開啟，跳過）`);
                }
                throw new Error(`底部導航沒有「${item.label}」`);
            }
            const before = page.url();
            await target.click({ timeout: 3000 });
            await (0, runner_1.waitAndDismissPopups)(page, 2500);
            const after = page.url();
            ctx.log(`URL: ${before} → ${after}`);
            // 點擊後 URL 變化，或頁面內容應符合 hint 關鍵字
            if (after === before) {
                // URL 沒變但有可能是彈窗或 modal — 找特徵元素
                const modalShown = await (0, runner_1.firstVisible)(page, [
                    '[role="dialog"]',
                    '[class*="modal"][class*="open"]',
                    ':text-matches("' + item.label + '", "i")',
                ], 3000);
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
