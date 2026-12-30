@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul || (echo Falta Node.js. Instalalo desde https://nodejs.org y vuelve a abrir este archivo. & pause & exit /b 1)
where git >nul 2>nul || (echo Falta Git. Instalalo desde https://git-scm.com y vuelve a abrir este archivo. & pause & exit /b 1)
if not exist node_modules call npm install
node src/open.mjs
pause
