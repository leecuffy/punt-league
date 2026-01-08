@echo off
echo ========================================
echo   PUNT LEAGUE - AUTO SETUP
echo ========================================
echo.
echo Starting your betting app automatically...
echo.

REM Change to the script's directory
cd /d "%~dp0"

echo [1/3] Installing dependencies...
call npm install

echo.
echo [2/3] Starting the development server...
echo.
echo ========================================
echo   YOUR APP IS STARTING!
echo ========================================
echo.
echo Press 'W' when you see the menu to open in browser
echo.

call npm run dev

pause
