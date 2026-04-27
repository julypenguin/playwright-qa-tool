# 🧪 QA 自動化驗證工具

> 專為不懂程式的 QA 人員設計的自動化網頁驗證工具
> 雙擊啟動 → 按按鈕 → 看結果，就是這麼簡單！

---

## 📖 目錄

- [🧪 QA 自動化驗證工具](#-qa-自動化驗證工具)
  - [📖 目錄](#-目錄)
  - [簡介](#簡介)
  - [環境需求](#環境需求)
  - [安裝步驟](#安裝步驟)
    - [1. Clone 專案](#1-clone-專案)
    - [2. 安裝依賴](#2-安裝依賴)
    - [3. 安裝 Playwright 瀏覽器](#3-安裝-playwright-瀏覽器)
    - [4. 編譯 TypeScript](#4-編譯-typescript)
    - [5. 啟動工具](#5-啟動工具)
  - [QA 使用方式](#qa-使用方式)
  - [執行測試](#執行測試)
  - [查看結果](#查看結果)
  - [開發者指南](#開發者指南)
    - [專案結構](#專案結構)
    - [新增測試案例](#新增測試案例)
  - [打包與發佈](#打包與發佈)

---

## 簡介

本工具基於 **Playwright + TypeScript + Express** 開發，提供一個友善的 Web UI 介面，讓 QA 人員能夠：

- ✅ **一鍵執行**自動化測試，不需要輸入任何指令
- ✅ **即時觀看**瀏覽器自動操作的過程
- ✅ **清楚看到**每個測試案例的通過 / 失敗結果
- ✅ **查看 Log**了解失敗原因，方便回報給開發人員

---

## 環境需求

| 項目 | 版本 | 說明 |
|------|------|------|
| **Node.js** | >= 18.x | [下載連結](https://nodejs.org/) |
| **npm** | >= 9.x | 隨 Node.js 一起安裝 |
| **作業系統** | Windows 10+ / macOS / Linux | 跨平台支援 |

> 💡 **給 QA 的打包版本不需要安裝 Node.js**，詳見 [打包與發佈](#打包與發佈)。

---

## 安裝步驟

### 1. Clone 專案

```bash
git clone 
cd playwright-qa-tool
```

### 2. 安裝依賴

```bash
npm install
```

### 3. 安裝 Playwright 瀏覽器

```bash
npx playwright install chromium
```

### 4. 編譯 TypeScript

```bash
npm run build
```

### 5. 啟動工具

```bash
npm start
```

## QA 使用方式

Windows 使用者： 雙擊 啟動工具.bat 即可。

Mac / Linux 使用者： 雙擊 啟動工具.sh 或在終端機執行

## 執行測試

1. 啟動後，瀏覽器會自動開啟操作介面
2. 你會看到所有可用的測試案例清單
3. 點擊單一測試的 「執行」 按鈕，或點擊 「▶ 執行全部測試」
4. 測試執行時，會另外開啟一個瀏覽器視窗，你可以看到自動化操作的過程
5. 測試結束後，狀態會顯示：
  * ✅ 通過 — 綠色標籤
  * ❌ 失敗 — 紅色標籤，並在 Log 區域顯示失敗原因

## 查看結果

* 每個測試案例旁邊會即時顯示狀態
* 畫面下方的 Log 面板 會記錄所有執行過程與錯誤訊息
* 如果測試失敗，請將 Log 內容截圖或複製，回報給開發人員


## 開發者指南

### 專案結構

playwright-qa-tool/
├── src/
│   ├── server.ts              # Express 伺服器，提供 API 與靜態檔案
│   ├── runner.ts              # Playwright 測試執行器 & 測試案例定義
│   └── tests/                 # （可選）將測試案例拆分為獨立檔案
│       ├── login.test.ts
│       └── homepage.test.ts
├── public/
│   └── index.html             # QA 操作介面（前端）
├── dist/                      # TypeScript 編譯輸出
├── package.json
├── tsconfig.json
├── 啟動工具.bat                # Windows 啟動腳本
├── 啟動工具.sh                 # Mac/Linux 啟動腳本
└── README.md                  # 本文件

### 新增測試案例

* 開啟 src/runner.ts，在 testCases 陣列中新增一筆:

```
// src/runner.ts
export const testCases: TestCase[] = [
  // ... 現有的測試案例
```

```
  // 2. 操作頁面元素
  await page.getByRole('button', { name: '加入購物車' }).first().click();
  await page.getByRole('link', { name: '前往結帳' }).click();

  // 3. 填寫表單
  await page.getByLabel('姓名').fill('測試用戶');
  await page.getByLabel('Email').fill('test@example.com');
  await page.getByRole('button', { name: '確認結帳' }).click();

  // 4. 驗證結果（失敗時 throw Error）
  await page.waitForURL(/order-success/);
  const successMsg = await page.textContent('.success-message');
  if (!successMsg?.includes('訂單成立')) {
    throw new Error(`結帳失敗，未顯示成功訊息。實際內容: "${successMsg}"`);
  }
},

```

* 新增後重新編譯並重啟即可：
```bash
npm run build
npm start
```

```
// 依照角色（推薦，最穩定）
page.getByRole('button', { name: '送出' })
page.getByRole('link', { name: '首頁' })
page.getByRole('textbox', { name: '帳號' })
```

```

> 💡 **小技巧**：使用 `npx playwright codegen <URL>` 可以錄製操作，自動產生程式碼！

### 設定檔說明

#### `src/runner.ts` 中的瀏覽器設定

```typescript
browser = await chromium.launch({
  headless: false,    // true = 背景執行（QA 看不到過程）
                      // false = 開啟瀏覽器視窗（QA 可以觀看）
  slowMo: 500,        // 每個動作間隔 500ms，讓 QA 看清楚操作過程
});

```

* src/server.ts 中的伺服器設定

```
const PORT = 3210;    // 操作介面的 Port，可自行修改
```

## 打包與發佈