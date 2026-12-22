@echo off
chcp 65001 >nul
cd /d "%~dp0"
where npm >nul 2>nul
if errorlevel 1 (
  echo Instale o Node.js LTS em https://nodejs.org e abra este arquivo de novo.
  pause
  exit /b
)
if not exist node_modules call npm install
call npm run dev -- --open
pause
