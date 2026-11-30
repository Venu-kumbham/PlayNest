@echo off
rem Developer mode: live reload at http://localhost:5173
cd /d "%~dp0"
title PlayNest (dev)
if not exist node_modules call npm install --no-audit --no-fund
call npm run dev -- --open
pause
