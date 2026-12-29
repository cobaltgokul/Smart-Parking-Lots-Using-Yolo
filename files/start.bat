@echo off
setlocal
title SmartPark
rem Works from any drive or folder: everything is relative to this file.
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto nonode

rem Install only when needed: first run, or after package-lock.json changes.
if not exist "node_modules\vite\bin\vite.js" goto install
fc /b "package-lock.json" "node_modules\.installed-lock.json" >nul 2>nul
if errorlevel 1 goto install
goto run

:install
echo.
echo  Setting up SmartPark. This happens once and needs about 80 MB plus internet.
echo.
rem The download cache stays in this folder and is removed after, so C: is not filled up.
call npm ci --no-audit --no-fund --cache "%~dp0.npm-cache"
if errorlevel 1 goto failed
copy /y "package-lock.json" "node_modules\.installed-lock.json" >nul
if exist ".npm-cache" rmdir /s /q ".npm-cache"

:run
echo.
echo  SmartPark is starting. Your browser will open by itself.
echo  Keep this window open. Close it to stop the app.
echo.
rem Runs Vite directly: npm shortcuts break when a folder name contains "&".
node "node_modules\vite\bin\vite.js" --open
goto end

:nonode
echo.
echo  Node.js is not installed. Get the LTS version from https://nodejs.org
echo  and then open this file again.
goto end

:failed
echo.
echo  Setup did not finish. Check your internet connection, close any other
echo  SmartPark window, and open this file again.

:end
echo.
pause
