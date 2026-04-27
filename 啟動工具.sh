#!/bin/bash
# QA 自動化驗證工具 - macOS / Linux 啟動腳本
# 雙擊本檔即可啟動工具，並自動開啟瀏覽器到操作介面。

set -e
cd "$(dirname "$0")"

PORT=3210

echo "==================================================="
echo "  🧪 QA 自動化驗證工具"
echo "==================================================="

if ! command -v node >/dev/null 2>&1; then
  echo "❌ 找不到 Node.js，請先到 https://nodejs.org/ 下載安裝。"
  read -p "按 Enter 鍵關閉…"
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "📦 第一次啟動，安裝依賴中…"
  npm install
fi

# 確認 Playwright Chromium 已下載；不論 node_modules 是否新裝都檢查一次
if ! ls "$HOME/Library/Caches/ms-playwright"/chromium-* >/dev/null 2>&1 && \
   ! ls "$HOME/.cache/ms-playwright"/chromium-* >/dev/null 2>&1; then
  echo "🌐 下載 Playwright Chromium 瀏覽器…"
  npx playwright install chromium
fi

echo "🛠  編譯 TypeScript…"
npm run build

echo "🚀 啟動伺服器…"
node dist/server.js &
SERVER_PID=$!

# 等待伺服器啟動後再開啟瀏覽器
sleep 2
URL="http://localhost:$PORT"
if command -v open >/dev/null 2>&1; then
  open "$URL"
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open "$URL"
fi

echo ""
echo "✅ 工具已啟動，瀏覽器應該會自動開啟："
echo "   $URL"
echo ""
echo "按 Ctrl+C 即可關閉工具。"
wait $SERVER_PID
