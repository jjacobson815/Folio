@echo off
setlocal
cd /d "%~dp0"
title Folio Portal - Local Dev Server

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js was not found on PATH. Install Node.js 20+ from https://nodejs.org/
  pause
  exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
  echo [ERROR] npm was not found on PATH.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [Folio Portal] Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo [ERROR] npm install failed.
    pause
    exit /b 1
  )
)

if not exist ".env.local" (
  echo [Folio Portal] Note: .env.local not found.
  echo   - Public showcase (/) and Folio builder (/demos/folio) run immediately in fallback mode.
  echo   - Copy .env.example to .env.local to enable /hub sign-in, Neon Postgres, and GitHub Actions.
  echo.
)

echo [Folio Portal] Starting Next.js dev server at http://localhost:3000 ...
echo   Press Ctrl+C to stop.
echo.

start "" /b cmd /c "timeout /t 3 /nobreak >nul & start "" http://localhost:3000"
call npm run dev
set "EXIT_CODE=%ERRORLEVEL%"

if not "%EXIT_CODE%"=="0" (
  echo.
  echo [Folio Portal] Dev server exited with code %EXIT_CODE%.
  pause
)
exit /b %EXIT_CODE%
