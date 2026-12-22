@echo off
setlocal
cd /d "%~dp0"
set "openFlag=--open"
set "devFlag="
set "offlineFile=Rainward-2.0.html"
set "portable="
:parse
if "%~1"=="" goto launch
if /i "%~1"=="--debug" (
  set "devFlag=--debug"
  set "offlineFile=Developer.html"
)
if /i "%~1"=="--no-open" set "openFlag="
if /i "%~1"=="--offline" set "portable=1"
shift
goto parse
:launch
if defined portable goto standalone
where.exe node.exe >nul 2>nul
if errorlevel 1 goto standalone
node.exe serve.mjs %openFlag% %devFlag%
if errorlevel 1 (
  if defined openFlag pause
  exit /b 1
)
exit /b 0
:standalone
if not exist "Rainward-2.0.html" (
  echo Missing Rainward-2.0.html. Extract the whole release or run npm run portable.
  if defined openFlag pause
  exit /b 1
)
echo Offline game in %offlineFile%
if defined openFlag start "" "%~dp0%offlineFile%"
exit /b 0
