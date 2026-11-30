@echo off
rem PlayNest - build and play in your browser. Double-click me. Close this window to stop.
cd /d "%~dp0"
title PlayNest
if not exist node_modules (
  echo Installing dependencies - first run only...
  call npm install --no-audit --no-fund
  if errorlevel 1 goto :fail
)
echo Building PlayNest...
call npm run build --silent
if errorlevel 1 goto :fail
echo.
echo  PlayNest is running at  http://localhost:4173
echo  Close this window to stop it.
echo.
start "" cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:4173"
call npx vite preview --port 4173 --strictPort
goto :end
:fail
echo.
echo Something went wrong - see the messages above.
:end
pause
