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
node -e "const fs=require('fs');const lines=fs.readFileSync('.local-secret','utf8').split(/\r?\n/).filter(Boolean);if(!lines[0])lines[0]=require('crypto').randomBytes(24).toString('hex');if(!lines[1])lines[1]=require('crypto').randomBytes(32).toString('hex');fs.writeFileSync('.local-secret',lines.slice(0,2).join('\n')+'\n')"
set /p SESSION_SECRET=<".local-secret"
for /f "delims=" %%L in ('node -e "console.log(require('fs').readFileSync('.local-secret','utf8').split(/\r?\n/)[1]||'')"') do set SECRETS_ENCRYPTION_KEY=%%L
echo Local session secret + secrets-encryption key loaded from .local-secret (keep it private - changing them signs everyone out / locks saved provider keys).
set NODE_ENV=production
set PORT=3000
start "" /b cmd /c "timeout /t 3 >nul && start http://127.0.0.1:3000"
node server\index.mjs
echo.
echo Server stopped.
pause
