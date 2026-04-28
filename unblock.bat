@echo off
chcp 65001 >/dev/null 2>&1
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
echo Done. Now double-click "start.bat" (or 啟動工具.bat) to launch.
pause
