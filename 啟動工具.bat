@echo off
chcp 65001 > nul
setlocal
cd /d "%~dp0"

set PORT=3210

echo ===================================================
echo   QA 自動化驗證工具
echo ===================================================

where node >nul 2>nul
if errorlevel 1 (
    echo [X] 找不到 Node.js，請先到 https://nodejs.org/ 下載安裝。
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo [*] 第一次啟動，安裝依賴中...
    call npm install
)

if not exist "%USERPROFILE%\AppData\Local\ms-playwright\chromium-*" (
    echo [*] 下載 Playwright Chromium 瀏覽器...
    call npx playwright install chromium
)

echo [*] 編譯 TypeScript...
call npm run build

echo [*] 啟動伺服器...
start "QA Tool Server" /MIN cmd /c "node dist\server.js"

timeout /t 2 /nobreak >nul
start "" "http://localhost:%PORT%"

echo.
echo [OK] 工具已啟動，瀏覽器應該會自動開啟：
echo      http://localhost:%PORT%
echo.
echo 關閉「QA Tool Server」視窗即可停止工具。
pause
