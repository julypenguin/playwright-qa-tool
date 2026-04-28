#!/usr/bin/env bash
# =============================================================================
# 打包 Windows 便攜版（給沒有 Node.js 的 QA 機器使用）
# 使用方式（在 Mac 上執行）：
#   bash scripts/build-portable-win.sh
# 輸出：dist-portable/playwright-qa-tool-portable-win-x64.zip
# =============================================================================
set -euo pipefail
cd "$(dirname "$0")/.."

NODE_VERSION="${NODE_VERSION:-20.11.1}"
OUT_DIR="dist-portable"
BUNDLE_NAME="playwright-qa-tool"
BUNDLE_DIR="$OUT_DIR/$BUNDLE_NAME"
ZIP_NAME="${BUNDLE_NAME}-portable-win-x64.zip"

echo "================================================="
echo "  打包 Windows 便攜版 QA 自動化驗證工具"
echo "================================================="

# ---------- 0. 前置檢查 ----------
for tool in curl unzip zip node; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    echo "[X] 找不到必要工具: $tool"
    exit 1
  fi
done

if [ ! -f node_modules/playwright-core/browsers.json ]; then
  echo "[X] 找不到 node_modules/playwright-core/browsers.json，請先 npm install"
  exit 1
fi

# ---------- 1. 取得 Chromium 版本資訊 ----------
CHROMIUM_REV=$(node -p "require('./node_modules/playwright-core/browsers.json').browsers.find(b=>b.name==='chromium').revision")
CHROMIUM_VER=$(node -p "require('./node_modules/playwright-core/browsers.json').browsers.find(b=>b.name==='chromium').browserVersion")
echo "[i] Playwright Chromium revision=$CHROMIUM_REV, version=$CHROMIUM_VER"

# ---------- 2. 編譯 TS ----------
echo "[1/9] 編譯 TypeScript..."
npm run build > /dev/null

# ---------- 3. 清空輸出資料夾 ----------
echo "[2/9] 準備輸出資料夾..."
rm -rf "$OUT_DIR"
mkdir -p "$BUNDLE_DIR"

# ---------- 4. 下載 Windows 便攜版 Node.js ----------
echo "[3/9] 下載 Node v$NODE_VERSION (Windows x64)..."
NODE_ZIP="$OUT_DIR/_node-win.zip"
curl -fsSL --retry 3 -o "$NODE_ZIP" \
  "https://nodejs.org/dist/v$NODE_VERSION/node-v$NODE_VERSION-win-x64.zip"
unzip -q "$NODE_ZIP" -d "$OUT_DIR/_node-extract"
mv "$OUT_DIR/_node-extract/node-v$NODE_VERSION-win-x64" "$BUNDLE_DIR/node-portable"
rm -rf "$OUT_DIR/_node-extract" "$NODE_ZIP"

# ---------- 5. 下載 Windows 版 Chromium（Playwright 用） ----------
PB_DIR="$BUNDLE_DIR/playwright-browsers"
mkdir -p "$PB_DIR/chromium-$CHROMIUM_REV" "$PB_DIR/chromium_headless_shell-$CHROMIUM_REV"

echo "[4/9] 下載 Chromium $CHROMIUM_VER (Windows x64)..."
curl -fsSL --retry 3 -o "$OUT_DIR/_chromium-win.zip" \
  "https://cdn.playwright.dev/builds/cft/$CHROMIUM_VER/win64/chrome-win64.zip"
unzip -q "$OUT_DIR/_chromium-win.zip" -d "$PB_DIR/chromium-$CHROMIUM_REV"
touch "$PB_DIR/chromium-$CHROMIUM_REV/DEPENDENCIES_VALIDATED"
touch "$PB_DIR/chromium-$CHROMIUM_REV/INSTALLATION_COMPLETE"
rm "$OUT_DIR/_chromium-win.zip"

echo "[5/9] 下載 Chromium Headless Shell (Windows x64)..."
curl -fsSL --retry 3 -o "$OUT_DIR/_chs-win.zip" \
  "https://cdn.playwright.dev/builds/cft/$CHROMIUM_VER/win64/chrome-headless-shell-win64.zip"
unzip -q "$OUT_DIR/_chs-win.zip" -d "$PB_DIR/chromium_headless_shell-$CHROMIUM_REV"
touch "$PB_DIR/chromium_headless_shell-$CHROMIUM_REV/DEPENDENCIES_VALIDATED"
touch "$PB_DIR/chromium_headless_shell-$CHROMIUM_REV/INSTALLATION_COMPLETE"
rm "$OUT_DIR/_chs-win.zip"

# ---------- 6. 複製專案檔案 ----------
echo "[6/9] 複製專案檔..."
cp -R dist "$BUNDLE_DIR/"
mkdir -p "$BUNDLE_DIR/src"
cp -R src/public "$BUNDLE_DIR/src/"
cp package.json package-lock.json "$BUNDLE_DIR/"

# ---------- 7. 安裝 production node_modules ----------
echo "[7/9] 安裝 production dependencies（不再下載瀏覽器）..."
(cd "$BUNDLE_DIR" && \
  PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 \
  PLAYWRIGHT_SKIP_VALIDATE_HOST_REQUIREMENTS=1 \
  npm install --omit=dev --no-audit --no-fund --silent)

# ---------- 8. 寫入 Windows 啟動腳本 + README ----------
echo "[8/9] 寫入啟動腳本..."

# 把 LF + 無 BOM 的內容轉成 CRLF + UTF-8 BOM，最大化 Windows 相容性
write_bat() {
  local out="$1"
  shift
  # UTF-8 BOM
  printf '\xEF\xBB\xBF' > "$out"
  # CRLF 行尾
  awk '{printf "%s\r\n", $0}' >> "$out"
}

write_bat "$BUNDLE_DIR/start.bat" <<'BAT'
@echo off
chcp 65001 >nul 2>&1
setlocal EnableExtensions
cd /d "%~dp0"

set "NODE_EXE=%~dp0node-portable\node.exe"
set "PLAYWRIGHT_BROWSERS_PATH=%~dp0playwright-browsers"
set "PORT=3210"

echo ===================================================
echo   QA Test Tool (Portable)
echo ===================================================
echo.

if not exist "%NODE_EXE%" (
    echo [X] node-portable\node.exe NOT FOUND.
    echo     The bundle is corrupted. Please re-extract the zip.
    pause
    exit /b 1
)

echo [*] Checking node.exe...
"%NODE_EXE%" --version
if errorlevel 1 (
    echo.
    echo [X] node.exe failed to run. Possible reasons:
    echo     1. Windows SmartScreen / Defender blocked it
    echo     2. Corporate antivirus quarantined it
    echo     3. Path contains special characters - try a plain English path
    echo.
    echo     Fix: double-click "unblock.bat" first, then try again.
    echo          Or right-click node-portable\node.exe -^> Properties -^>
    echo          Security -^> tick "Unblock" -^> Apply.
    pause
    exit /b 1
)

echo.
echo [*] Starting server (a new window will open)...
start "QA Tool Server" cmd /k ""%NODE_EXE%" dist\server.js"

timeout /t 2 /nobreak >nul
start "" "http://localhost:%PORT%"

echo.
echo [OK] Tool started: http://localhost:%PORT%
echo     Server window title: "QA Tool Server" (keep it open).
echo.
echo Close the "QA Tool Server" window to stop.
echo.
pause
BAT

# 中文檔名 = 英文 .bat 的別名（內容完全相同）
cp "$BUNDLE_DIR/start.bat" "$BUNDLE_DIR/啟動工具.bat"

# 解除「來自網路下載」封鎖標記
write_bat "$BUNDLE_DIR/unblock.bat" <<'BAT'
@echo off
chcp 65001 >nul 2>&1
echo ===================================================
echo   Unblocking files (removing Mark of the Web)
echo ===================================================
echo.
echo This will remove the "downloaded from internet" attribute
echo from all files in this folder so Windows stops blocking them.
echo.
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "Get-ChildItem -Path '%~dp0' -Recurse -Force | Unblock-File -ErrorAction SilentlyContinue"
echo.
echo Done. Now double-click "start.bat" (or "啟動工具.bat") to launch.
pause
BAT

cat > "$BUNDLE_DIR/README-QA.txt" <<'TXT'
QA 自動化驗證工具 - 便攜版（Windows）

============================================================
使用方式
============================================================
  1. 雙擊「啟動工具.bat」（或 start.bat）啟動工具
  2. 瀏覽器會自動開啟操作介面（http://localhost:3210）
  3. 第一次使用：
     a. 點「🪟 開啟手動登入」→ Playwright 視窗會自動開啟首頁
     b. 在視窗內手動完成登入（含驗證碼）
     c. 完成後切回本工具點「💾 儲存工作階段」
     d. 之後重啟工具仍會記得登入狀態

============================================================
打不開？解決順序
============================================================
  狀況 A：雙擊「啟動工具.bat」沒反應 / 視窗閃一下就關
    → 先雙擊「unblock.bat」解除「網路下載封鎖」標記，再試一次

  狀況 B：仍然閃爍即關 / 中文檔名打不開
    → 改雙擊「start.bat」（英文檔名版本，內容完全相同）

  狀況 C：跳出 SmartScreen 警告
    → 點「其他資訊」→「仍要執行」

  狀況 D：node.exe 被防毒軟體隔離
    → 請 IT 把整個工具資料夾加入防毒例外清單

  狀況 E：解壓後路徑很深 / 含特殊字元
    → 把整個資料夾移到較短的純英文路徑（例如 C:\qa-tool\）

============================================================
注意事項
============================================================
  - 不必另外安裝 Node.js 或瀏覽器，所有東西都在資料夾內
  - 解壓後請保持資料夾結構完整
  - 若需重置：點工具上方「🗑 清除」即可清除登入工作階段
TXT

# ---------- 9. 打包成 zip ----------
echo "[9/9] 打包成 zip..."
(cd "$OUT_DIR" && zip -qr "$ZIP_NAME" "$BUNDLE_NAME")

SIZE=$(du -h "$OUT_DIR/$ZIP_NAME" | awk '{print $1}')
TOTAL_FILES=$(find "$BUNDLE_DIR" | wc -l | tr -d ' ')

echo ""
echo "================================================="
echo "  完成！"
echo "    輸出檔: $OUT_DIR/$ZIP_NAME"
echo "    大小:   $SIZE"
echo "    檔案數: $TOTAL_FILES"
echo "================================================="
echo ""
echo "  QA 操作流程："
echo "    1. 把 $ZIP_NAME 傳給 QA"
echo "    2. QA 解壓到任何位置"
echo "    3. 雙擊「啟動工具.bat」即可"
