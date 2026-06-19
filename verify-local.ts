/**
 * 本地 headless 驗證:對 https://localhost:9527/ 以 guest(未登入)跑所有「非登入」測試案例,
 * 輸出 pass / fail / skip 摘要。全程 headless,不開可見視窗。
 *
 * 用法: npx ts-node verify-local.ts   (在 playwright-qa-tool 目錄)
 */
import { chromium, devices } from 'playwright';
import { testCases, SkipTest } from './src/runner';

const BASE_URL = 'https://localhost:9527/';

async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    ...devices['iPhone 13'],
    locale: 'zh-TW',
    ignoreHTTPSErrors: true,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.setDefaultNavigationTimeout(30000);

  // 模式與過濾：
  //   node verify-local.ts                  → 跑非登入案例
  //   node verify-local.ts --login          → 跑需登入案例（測試開頭會 ensureLogin 帶 token 登入）
  //   node verify-local.ts --all            → 跑全部
  //   node verify-local.ts <idSubstr> ...   → 只跑 id 含關鍵字者（可搭配 --login/--all）
  const argv = process.argv.slice(2);
  const loginMode = argv.includes('--login');
  const allMode = argv.includes('--all');
  const filters = argv.filter((a) => !a.startsWith('--'));
  const targets = testCases.filter((tc) => {
    const modeOk = allMode ? true : loginMode ? tc.requiresLogin : !tc.requiresLogin;
    const filterOk = filters.length === 0 || filters.some((f) => tc.id.includes(f));
    return modeOk && filterOk;
  });
  let passed = 0;
  let failed = 0;
  let skipped = 0;
  const fails: { id: string; error: string }[] = [];

  for (const tc of targets) {
    const t0 = Date.now();
    try {
      await tc.run(page, { baseURL: BASE_URL, log: () => undefined });
      passed += 1;
      console.log(`✅ PASS  ${tc.id}  (${Date.now() - t0}ms)`);
    } catch (err) {
      if (err instanceof SkipTest) {
        skipped += 1;
        console.log(`⏭  SKIP  ${tc.id}  — ${err.message}`);
      } else {
        failed += 1;
        const msg = err instanceof Error ? err.message : String(err);
        fails.push({ id: tc.id, error: msg });
        console.log(`❌ FAIL  ${tc.id}  — ${msg}`);
      }
    }
  }

  console.log('\n==================== 摘要 ====================');
  console.log(`非登入案例: ${targets.length}　✅ ${passed}　❌ ${failed}　⏭ ${skipped}`);
  if (fails.length) {
    console.log('\n失敗清單:');
    for (const f of fails) console.log(`  - ${f.id}: ${f.error}`);
  }

  await browser.close();
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
