@echo off
set "STARTUP_DIR=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
set "SHORTCUT_PATH=%STARTUP_DIR%\HEIC to JPG Converter Background.lnk"

if exist "%SHORTCUT_PATH%" (
    del "%SHORTCUT_PATH%"
    echo Auto-Start Disabled. Shortcut removed from Windows Startup folder.
) else (
    echo Auto-Start was not enabled.
)
pause
