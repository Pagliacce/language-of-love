@echo off
chcp 65001 >nul
cd /d "%~dp0"
where npm >nul 2>nul
if errorlevel 1 (
  echo Instale o Node.js LTS em https://nodejs.org e abra este arquivo de novo.
  pause
  exit /b
)
echo Preparando o teste local. Nada vai para a internet. A primeira vez demora alguns minutos.
call npm install
if errorlevel 1 goto erro
call npm run build
if errorlevel 1 goto erro
rem CI evita a pergunta de confirmacao ao criar o banco local
set CI=1
call npx wrangler d1 migrations apply language-of-love --local
if errorlevel 1 goto erro
set CI=
echo.
echo O site abre sozinho em http://localhost:8787
echo Deixe esta janela aberta. Para parar, feche-a.
echo.
start "" /b powershell -NoProfile -WindowStyle Hidden -Command "for($i=0;$i -lt 60;$i++){try{Invoke-WebRequest -UseBasicParsing http://localhost:8787 | Out-Null; Start-Process http://localhost:8787; break}catch{Start-Sleep 1}}"
call npx wrangler dev --port 8787
pause
exit /b
:erro
echo.
echo Algo falhou. Tire um print desta janela .
pause
