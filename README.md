# 🧪 QA 自動化驗證工具

> 專為不懂程式的 QA 人員設計的自動化網頁驗證工具
> 雙擊啟動 → 按按鈕 → 看結果，就是這麼簡單！

---

## 📖 目錄

- [簡介](#簡介)
- [QA 使用方式（便攜版 - 推薦）](#qa-使用方式便攜版---推薦)
- [操作介面說明](#操作介面說明)
- [手動登入工作階段](#手動登入工作階段)
- [切換測試目標 URL](#切換測試目標-url)
- [執行測試 / 查看結果](#執行測試--查看結果)
- [開發者指南](#開發者指南)
  - [環境需求](#環境需求)
  - [安裝步驟](#安裝步驟)
  - [專案結構](#專案結構)
  - [新增 / 修改測試案例](#新增--修改測試案例)
  - [打包 Windows 便攜版](#打包-windows-便攜版)
- [設定檔說明](#設定檔說明)

---

## 簡介

本工具基於 **Playwright + TypeScript + Express** 開發，提供 Web UI 讓 QA 人員：

- ✅ **一鍵執行** 自動化測試，不用輸入任何指令
- ✅ **即時觀看** 瀏覽器自動操作的過程
- ✅ **清楚看到** 每個測試案例的通過 / 失敗 / 跳過 / 進行中狀態
- ✅ **查看 Log** 了解失敗原因，方便回報給開發人員
- ✅ **登入工作階段** 一次手動登入後可永久重用（重啟工具仍有效）
- ✅ **多目標切換** 工具列下拉選單即可切換不同網站，各自獨立保存登入

目前測試覆蓋 7 個區塊（共 80 個測試案例）：
**Header / 首頁 / 個人中心 / 體育 / 游戏 / 側邊欄 / Footer**

---

## QA 使用方式（便攜版 - 推薦）

QA 機器**不需要安裝任何東西**（不必裝 Node.js、不必裝瀏覽器），所有運行環境已打包好：

### 1. 解壓縮

把開發人員給的 `playwright-qa-tool-portable-win-x64.zip` 解壓到任意位置。

> 📁 解壓後不要移動或刪除子資料夾（`node-portable/`、`playwright-browsers/`、`node_modules/` 都需要保留）。

### 2. 雙擊啟動

雙擊資料夾內的 **「啟動工具.bat」**（或 **`start.bat`** 英文檔名版本，內容完全相同）。

- 會跳出黑色視窗（QA Tool Server），不要關掉它
- 預設瀏覽器會自動開啟 `http://localhost:3210` 的操作介面
- 如果瀏覽器沒有自動打開，自行打開瀏覽器並輸入這個網址即可

### 3. 結束工具

關掉「QA Tool Server」黑色視窗即可。

### 打不開？排錯順序

| 狀況 | 解法 |
| --- | --- |
| 雙擊 `啟動工具.bat` 沒反應 / 黑色視窗閃一下就關 | 先雙擊資料夾內的 **`unblock.bat`** 解除「來自網路下載」封鎖標記，再試一次 |
| 仍然閃爍即關，或中文檔名沒反應 | 改雙擊英文檔名版 **`start.bat`**（功能相同） |
| 跳出 SmartScreen 警告（藍色畫面） | 點「**其他資訊**」→「**仍要執行**」 |
| `node.exe` 被防毒軟體（Norton / McAfee / 趨勢科技…）隔離 | 請 IT 把整個工具資料夾加入防毒例外清單 |
| 解壓位置路徑很深 / 含中文 / 含空格 | 把資料夾整個移到較短的純英文路徑（例如 `C:\qa-tool\`） |

`啟動工具.bat` 啟動時會先試跑 `node.exe --version`，如果連最基本的版本檢查都失敗，視窗**不會自動關閉**，會列出可能原因，方便回報給開發人員。

---

## 操作介面說明

打開介面後會看到：

| 區塊 | 說明 |
| --- | --- |
| **▶ 執行全部測試** | 從上到下依序跑所有測試案例 |
| **■ 停止 / 重置** | 中止目前的執行，並關閉 Playwright 瀏覽器 |
| **清空 Log** | 清空畫面下方的 Log 面板 |
| **測試目標（下拉選單）** | 切換要驗證的網站；切換時會關掉瀏覽器並改載對應網站的登入工作階段 |
| **🪟 開啟手動登入** | 開一個 Playwright 視窗，由 QA 自己手動登入 |
| **💾 儲存工作階段** | 把當下的 cookies + localStorage 存到磁碟（每個網站各自一份，重啟仍有效） |
| **🗑 清除** | 刪除「目前選的這個網站」已儲存的登入工作階段 |
| **狀態統計列** | 顯示 通過 / 失敗 / 進行中 / 跳過 / 待測 件數 |
| **測試清單** | 每一筆都有獨立的「執行」按鈕，可單獨重跑 |
| **即時 Log（深色面板）** | 顯示測試流程、選擇器、URL 變化、錯誤訊息 |

每個測試的狀態徽章顏色：
- 🟢 **通過**：綠色
- 🔴 **失敗**：紅色（請看 Log 找錯誤訊息）
- 🟡 **進行中**：橘色
- ⚪ **跳過**：灰色（多半是「需登入但未儲存工作階段」或「後台條件未開啟」）
- 待測：灰底

---

## 手動登入工作階段

很多測試需要登入後才能執行（例如個人中心 / 投注區）。為避免每次都重新登入觸發反詐機制，工具改用**手動登入一次 + 儲存工作階段**的流程：

### 第一次設定（只需做一次）

1. 點工具列上的 **🪟 開啟手動登入**
   → Playwright 會開一個瀏覽器視窗，自動帶到首頁
2. 在那個視窗內**手動完成登入**
   - 輸入手機 / Email
   - 點「Send」收驗證碼
   - 輸入驗證碼 → 完成登入
3. 看到自己的頭像 / 餘額後，回到本工具點 **💾 儲存工作階段**
   - 旁邊小字會變成「已儲存（重啟工具仍有效）」
4. 之後跑任何 `requiresLogin` 的測試都會用這個 session，**不會被反詐機制擋**

### 重置登入

需要切換帳號或測試「未登入狀態」時：

1. 點 **🗑 清除**
2. 跳出確認對話框 → 確定
3. 之後的測試都會以未登入狀態執行（需登入的測試會被標為「跳過」）

> 💡 每個網站的工作階段各自存成一份檔案：
>
> - `.qa-auth-state-okbet_v1_cxsport_net.json`
> - `.qa-auth-state-phuat_abaoooiap_com.json`
>
> 整個資料夾移到別台電腦也能保留登入狀態。

---

## 切換測試目標 URL

工具預設驗證 `https://okbet-v1.cxsport.net/`，但工具列上「**測試目標**」下拉選單可切到：

- `https://okbet-v1.cxsport.net/`（預設）
- `https://phuat.abaoooiap.com/`

切換時會自動：

1. 關掉目前的 Playwright 瀏覽器（兩個網站 cookies 不通用）
2. 把測試清單全部重置為「待測」
3. 載入新網站對應的登入工作階段（如果存過的話）
4. 上方的 auth 狀態徽章會即時更新（已儲存／未儲存）

切換選擇會記在工具資料夾的 `.qa-config.json`，**重啟後會自動回到上次選的目標**。

---

## 執行測試 / 查看結果

### 執行測試

兩種方式：
- **單一測試**：每筆測試右側有「執行」按鈕，點下去就跑那一筆
- **整批測試**：左上「▶ 執行全部測試」，會從上到下依序跑

執行時會自動跳出 Playwright 瀏覽器視窗，你可以**即時看到每一步操作**（點按鈕、跳轉頁面、填表單等）。

### 查看結果

1. **每筆測試右側狀態徽章** 即時更新
2. **下方 Log 面板** 記錄完整流程：
   - `▶ 開始執行：xxx` 開始一個測試
   - `[testId] 點擊登入按鈕：…` 操作步驟
   - `✅ 結果：xxx → 通過（1234ms）` 通過
   - `❌ 結果：xxx → 失敗（…） 錯誤：…` 失敗 + 錯誤訊息
   - `⏭ 結果：xxx → 跳過（…）` 跳過原因
3. **通過 / 失敗 件數** 在頂部統計列

### 失敗了怎麼辦？

1. 看 Log 面板裡那個測試的錯誤訊息（通常會寫「找不到 X 元素」、「URL 沒跳轉」等）
2. **截圖整個畫面**（操作介面 + Playwright 視窗目前的狀態）
3. 把截圖跟 Log 內容回報給開發人員

---

## 開發者指南

### 環境需求

| 項目 | 版本 | 說明 |
|------|------|------|
| **Node.js** | >= 18.x | [下載連結](https://nodejs.org/) |
| **npm** | >= 9.x | 隨 Node.js 一起安裝 |
| **作業系統** | macOS / Windows / Linux | 跨平台 |

### 安裝步驟

```bash
# 1. 安裝 dependencies
npm install

# 2. 下載 Playwright 瀏覽器（首次需要）
npx playwright install chromium

# 3. 編譯 TypeScript
npm run build

# 4. 啟動工具（編譯 + 啟動伺服器）
npm start
```

啟動後瀏覽器會自動打開 `http://localhost:3210`。

> 💡 macOS 開發者也可以雙擊 `啟動工具.sh` 自動啟動。

### 專案結構

```
playwright-qa-tool/
├── src/
│   ├── server.ts                # Express 伺服器（API + SSE）
│   ├── runner.ts                # TestRunner（共用 page、登入工作階段、helper）
│   ├── public/
│   │   └── index.html           # QA 操作介面（純 HTML + JS）
│   └── tests/                   # 測試案例（按區塊拆檔）
│       ├── header.test.ts       # FloatLoginBar 上方浮動列
│       ├── homepage.test.ts     # 推廣 / 上方導航 / 底部導航
│       ├── profile.test.ts      # 個人中心
│       ├── sports-game.test.ts  # 體育 + 游戏
│       ├── sidebar.test.ts      # 側邊欄
│       ├── footer.test.ts       # Footer
│       └── login.test.ts        # （已停用，保留為空 module）
├── scripts/
│   └── build-portable-win.sh    # 打包 Windows 便攜版的腳本
├── dist/                        # TypeScript 編譯輸出
├── dist-portable/               # 便攜版打包輸出（執行 build-portable-win.sh 後產生）
├── .qa-auth-state.json          # （runtime 產生）登入工作階段
├── package.json
├── tsconfig.json
├── 啟動工具.bat                 # Windows 啟動腳本（dev 模式）
├── 啟動工具.sh                  # macOS / Linux 啟動腳本
└── README.md
```

### 新增 / 修改測試案例

每個測試案例的型別：

```ts
interface TestCase {
  id: string;          // 唯一 ID，例如 'header.login-button'
  category: string;    // 大分類，會在 UI 變成分組標題
  topic: string;       // 中分類，每個項目的標題
  checkPoint: string;  // 檢查點，副標題
  requiresLogin?: boolean;  // 需登入的測試（未儲存工作階段時自動 skip）
  run: (page: Page, ctx: TestContext) => Promise<void>;
}
```

範例（在 `src/tests/header.test.ts`）：

```ts
{
  id: 'header.search-icon',
  category: 'Header',
  topic: '搜索 icon',
  checkPoint: '點擊跳轉搜索頁',
  async run(page, ctx) {
    await gotoHome(page, ctx);
    const found = await firstVisible(page, ['button[class*="searchIcon"]']);
    if (!found) throw new Error('找不到搜尋按鈕');
    await page.locator(found.selector).nth(found.index).click();
    await page.waitForTimeout(2000);
    if (!/third-game-new-search/.test(page.url())) {
      throw new Error(`URL 沒跳轉到搜尋頁：${page.url()}`);
    }
  },
}
```

#### 共用 helper（在 `runner.ts`）

| 函式 | 用途 |
| --- | --- |
| `gotoHome(page, ctx)` | 開首頁、等版面、自動關 PAGCOR 同意彈窗 |
| `dismissPopups(page)` | 多輪偵測並關閉所有彈窗（不含 sidebar 等禁區） |
| `dismissAgeGate(page)` | 只關 PAGCOR 同意彈窗（不關活動彈窗） |
| `waitAndDismissPopups(page, ms)` | 點擊觸發導航後使用：等待 + 關彈窗 |
| `firstVisible(page, selectors, ms)` | 多 selector 候選，找第一個可見的回傳 |
| `expectVisible(page, selectors, desc, ms)` | 找不到就丟錯，錯誤訊息含 `desc` |
| `SkipTest`（class） | 從測試內部主動標 skipped 的例外 |

#### Selector 寫法 tips

- **避免 CSS Modules 的 hash**：用 `[class*="原始名"]` 部分比對
- **大小寫不敏感、容忍空白**：用 `:text-matches("^\\s*label\\s*$", "i")`
- **排除誤命中的容器**：例如 `[class*="menuItem"]:not([class*="Wrapper"])`
- **點擊 `:has(...)` 包圍的元素時要小心**：父容器中心點可能落在錯的子元素上，盡量點最內層的可點元件

#### 修改完成後

```bash
npm run build && npm start
# 或：
npm run dev    # ts-node 直接跑（免編譯）
```

### 打包 Windows 便攜版

給 QA 機器用的「零安裝」便攜版（包含 Node.js + Chromium + 所有依賴）：

```bash
bash scripts/build-portable-win.sh
```

執行流程：
1. 編譯 TypeScript
2. 從 `node_modules/playwright-core/browsers.json` 讀出 Chromium 版本
3. 下載 Windows 版 Node.js（從 nodejs.org）
4. 下載 Windows 版 Chromium（從 cdn.playwright.dev）
5. 在 bundle 內 `npm install --omit=dev`
6. 寫入 `啟動工具.bat`（指向便攜版 node.exe + 設 `PLAYWRIGHT_BROWSERS_PATH`）
7. 打包成 `dist-portable/playwright-qa-tool-portable-win-x64.zip`（約 337 MB）

把 zip 給 QA → 解壓 → 雙擊 `啟動工具.bat` → 開始用。

#### 設定參數

可以用環境變數覆寫 Node 版本：

```bash
NODE_VERSION=20.18.0 bash scripts/build-portable-win.sh
```

#### 已知注意事項

- 解壓路徑深度過深 / 路徑含特殊字元可能導致 Chromium 啟動失敗
- 公司 antivirus / SmartScreen 可能對未簽署的 `node.exe` / `chrome.exe` 警告 → 需在 IT 端列為例外
- 首次啟動稍慢（Chromium 初次解開字體 / shaders 需 10–20 秒）

---

## 設定檔說明

### `src/runner.ts` 中的瀏覽器設定

```ts
export const HEADLESS = false;   // true = 背景跑（QA 看不到）
export const SLOW_MO = 400;       // 每個動作的延遲毫秒
export const VIEWPORT = devices['iPhone 13'].viewport;  // 主流程文件以 H5 行動版為主
export const USER_AGENT = devices['iPhone 13'].userAgent;
```

### `src/server.ts` 中的伺服器設定

```ts
const PORT = 3210;  // 操作介面的 Port，可自行修改
```

### 測試目標 URL（多目標）

```ts
// runner.ts
export const BASE_URLS = [
  'https://okbet-v1.cxsport.net/',
  'https://phuat.abaoooiap.com/',
] as const;
export const DEFAULT_BASE_URL: BaseUrl = BASE_URLS[0];
```

要新增可選目標，把網址加進 `BASE_URLS` 陣列，前端 UI 的下拉選單會自動帶出。執行階段資料：

- `.qa-config.json` — 記錄 QA 上次選的目標 URL
- `.qa-auth-state-<host>_<path>.json` — 每個 URL 各自一份的登入工作階段
