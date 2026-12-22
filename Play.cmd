@echo off
cd /d "%~dp0"
where.exe node.exe >nul 2>nul
if errorlevel 1 (
  start "" "%~dp0Rainward.html"
  exit /b
)
node serve.mjs --open %*
if errorlevel 1 pause

