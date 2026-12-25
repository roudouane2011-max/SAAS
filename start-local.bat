@echo off
chcp 65001 >nul
title EL GOLEA CLOUD - Local Server
cd /d "%~dp0"
echo ============================================
echo   EL GOLEA CLOUD - Local Trial
echo   Open http://127.0.0.1:3000 in your browser
echo   Close this window (or Ctrl+C) to stop.
echo ============================================
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo [ERROR] Node.js was not found on this computer.
  echo Install Node.js 20 LTS from https://nodejs.org
  echo then double-click this file again.
  echo.
  pause
  exit /b 1
)
node --version
if not exist "node_modules\" (
  echo.
  echo [1/3] Installing dependencies - first run only, may take a few minutes...
  call npm install
  if errorlevel 1 (
    echo [ERROR] npm install failed. Check your internet connection and retry.
    pause
    exit /b 1
  )
)
if not exist "dist\index.html" (
  echo.
  echo [2/3] Building the interface...
  call npm run build
  if errorlevel 1 (
    echo [ERROR] Build failed. See the errors above.
    pause
    exit /b 1
  )
)
echo.
echo [3/3] Starting server...
if not exist ".local-secret" node -e "require('fs').writeFileSync('.local-secret', require('crypto').randomBytes(24).toString('hex'))"
set /p SESSION_SECRET=<".local-secret"
echo Local session secret loaded from .local-secret (keep it private - changing it signs everyone out).
set NODE_ENV=production
set PORT=3000
start "" /b cmd /c "timeout /t 3 >nul && start http://127.0.0.1:3000"
node server\index.mjs
echo.
echo Server stopped.
pause
