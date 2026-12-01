@echo off
REM Finch for Android - build the debug APK.
REM 1) regenerate the web bundle into app\src\main\assets\www
REM 2) assemble with the Gradle wrapper
setlocal
cd /d "%~dp0..\tests"
call npm run build:web || exit /b 1
cd /d "%~dp0"
call gradlew.bat assembleDebug || exit /b 1
echo.
echo APK: %~dp0app\build\outputs\apk\debug\FN-x.y.z-debug.apk
echo Install on a connected device:  adb install -r app\build\outputs\apk\debug\FN-x.y.z-debug.apk
