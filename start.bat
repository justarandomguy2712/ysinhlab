@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul || (echo Can cai Node.js 18 tro len: https://nodejs.org & pause & exit /b 1)
start "" http://localhost:5178
node server.js
pause
