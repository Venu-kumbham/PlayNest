@echo off
rem PlayNest on your phone/tablet (same Wi-Fi). Double-click me, then open the address shown on the device.
cd /d "%~dp0"
title PlayNest (phone mode)
if not exist node_modules (
  call npm install --no-audit --no-fund
  if errorlevel 1 goto :fail
)
call npm run build --silent
if errorlevel 1 goto :fail
set IP=localhost
for /f "usebackq delims=" %%i in (`powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\lan-ip.ps1"`) do set IP=%%i
echo.
echo  On your phone or tablet (same Wi-Fi) open:
echo.
echo      http://%IP%:4173
echo.
echo  If Windows asks about the firewall, choose Allow for Private networks.
echo  Close this window to stop.
echo.
call npx vite preview --host --port 4173 --strictPort
goto :end
:fail
echo Something went wrong - see the messages above.
:end
pause
