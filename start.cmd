@echo off
cd /d "%~dp0"
where node >nul 2>nul || (
  echo MyChoice requires Node.js 20.19 or later.
  pause
  exit /b 1
)
node server.js --open
if errorlevel 1 pause
