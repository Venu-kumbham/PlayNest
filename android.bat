@echo off
rem Builds the web app, syncs it into the Android project and opens Android Studio.
cd /d "%~dp0"
title PlayNest (Android)
where java >nul 2>nul
if errorlevel 1 (
  echo Java was not found. Install Android Studio first: https://developer.android.com/studio
  echo Tip: no local tools? Push to GitHub and download the APK from the Actions tab instead.
  pause
  exit /b 1
)
if not exist node_modules call npm install --no-audit --no-fund
call npm run android
pause
