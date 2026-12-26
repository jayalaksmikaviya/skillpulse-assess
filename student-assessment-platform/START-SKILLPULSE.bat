@echo off
setlocal EnableDelayedExpansion
title SkillPulse Assess — Auto Launcher

cd /d "%~dp0"

echo ============================================================================
echo   SkillPulse Assess — Student Assessment ^& Trainer Monitoring Platform
echo ============================================================================
echo.

REM 1. Copy latest frontend files into Spring Boot static folder so ONE server serves UI + API
if not exist "backend\src\main\resources\static" mkdir "backend\src\main\resources\static"
copy /Y "index.html" "backend\src\main\resources\static\" >nul
copy /Y "styles.css" "backend\src\main\resources\static\" >nul
copy /Y "*.js" "backend\src\main\resources\static\" >nul
echo [OK] Frontend files synced to backend\src\main\resources\static\

REM 2. Detect LAN IP address for classroom / student access
set "LAN_IP=localhost"
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4 Address" ^| findstr /v "169.254"') do (
    set "TEMP_IP=%%a"
    set "LAN_IP=!TEMP_IP: =!"
    goto :got_ip
)
:got_ip

REM 3. Check if Maven + Java are installed
where mvn >nul 2>&1
if %errorlevel%==0 (
    echo [OK] Maven detected. Starting Spring Boot backend on port 8080...
    echo.
    echo   STAFF / TRAINER LINK : http://localhost:8080/?portal=staff
    echo   STUDENT LINK         : http://localhost:8080/?portal=student
    echo   DIRECT TEST JOIN     : http://localhost:8080/?portal=student^&code=JFS482
    echo.
    echo   Share on same Wi-Fi / LAN:
    echo   STAFF (LAN)          : http://!LAN_IP!:8080/?portal=staff
    echo   STUDENT (LAN)        : http://!LAN_IP!:8080/?portal=student
    echo   H2 DB Console        : http://localhost:8080/h2-console
    echo.
    echo Opening Staff and Student tabs in your browser in 12 seconds...
    start "" cmd /c "timeout /t 12 /nobreak >nul & start http://localhost:8080/?portal=staff & start http://localhost:8080/?portal=student"
    cd backend
    mvn spring-boot:run
    goto :eof
)

REM 4. Fallback if Maven is not installed: serve with Python on port 8080 or open index.html
where python >nul 2>&1
if %errorlevel%==0 (
    echo [INFO] Maven not found on PATH. Launching instant browser server on port 8080...
    echo   Click "Continue in Offline Demo Mode" on the login screen.
    echo   STAFF LINK   : http://localhost:8080/?portal=staff
    echo   STUDENT LINK : http://localhost:8080/?portal=student
    start "" "http://localhost:8080/?portal=staff"
    start "" "http://localhost:8080/?portal=student"
    python -m http.server 8080
    goto :eof
)

echo [INFO] Neither Maven nor Python found. Opening index.html directly in your browser...
start "" "%~dp0index.html?portal=staff"
start "" "%~dp0index.html?portal=student"
echo Done! Click "Continue in Offline Demo Mode" to test without a backend.
pause
