@echo off
chcp 65001 >/dev/null 2>&1
setlocal EnableExtensions
cd /d "%~dp0"

set "PORT=3210"

echo ===================================================
echo   QA Test Tool (Dev Mode)
echo ===================================================
echo.

echo [*] Checking node.exe...
where node >/dev/null 2>/dev/null
if errorlevel 1 (
    echo.
    echo [X] Node.js NOT found. Please install LTS from https://nodejs.org/
    pause
    exit /b 1
)
node --version
if errorlevel 1 (
    echo.
    echo [X] node.exe failed to run. Possible reasons:
    echo     1. Windows SmartScreen / Defender blocked it
    echo     2. Corporate antivirus quarantined it
    echo     3. Path contains special characters - try a plain English path
    echo.
    echo     Fix: double-click "unblock.bat" first, then try again.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo.
    echo [*] First time setup - installing dependencies (~30s)...
    call npm install
    if errorlevel 1 (
        echo [X] npm install failed.
        pause
        exit /b 1
    )
)

if not exist "%USERPROFILE%\AppData\Local\ms-playwright\chromium-*" (
    echo.
    echo [*] Downloading Playwright Chromium browser (~1-2 min, 250MB)...
    call npx playwright install chromium
    if errorlevel 1 (
        echo [X] playwright install failed.
        pause
        exit /b 1
    )
)

echo.
echo [*] Building TypeScript...
call npm run build
if errorlevel 1 (
    echo [X] Build failed.
    pause
    exit /b 1
)

echo.
echo [*] Starting server (a new window will open)...
start "QA Tool Server" cmd /k "node dist\server.js"

timeout /t 2 /nobreak >/dev/null
start "" "http://localhost:%PORT%"

echo.
echo [OK] Tool started: http://localhost:%PORT%
echo     Server window title: "QA Tool Server" (keep it open).
echo.
echo Close the "QA Tool Server" window to stop.
echo.
pause
