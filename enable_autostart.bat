@echo off
set "STARTUP_DIR=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
set "SHORTCUT_PATH=%STARTUP_DIR%\HEIC to JPG Converter Background.lnk"

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ws = New-Object -ComObject WScript.Shell; " ^
  "$s = $ws.CreateShortcut('%SHORTCUT_PATH%'); " ^
  "$s.TargetPath = 'd:\projects\new-project\.venv\Scripts\pythonw.exe'; " ^
  "$s.Arguments = '-m uvicorn web.server:app --host 127.0.0.1 --port 8000'; " ^
  "$s.WorkingDirectory = 'd:\projects\new-project'; " ^
  "$s.IconLocation = 'd:\projects\new-project\app_icon.ico'; " ^
  "$s.Description = 'HEIC to JPG Background Service'; " ^
  "$s.Save();"

echo.
echo ========================================================
echo  Auto-Start Enabled!
echo  HEIC to JPG Converter will now be ready on Windows boot.
echo ========================================================
echo.
pause
