@echo off
rem Runs every game's smoke test + logic tests.
cd /d "%~dp0"
title PlayNest tests
if not exist node_modules call npm install --no-audit --no-fund
call npm test
pause
