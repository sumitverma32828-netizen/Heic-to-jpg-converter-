@echo off
title HEIC to JPG Converter Web App
echo ========================================================
echo   Starting HEIC to JPG High-Fidelity Web Application...
echo ========================================================
cd /d "%~dp0"

if not exist ".venv\Scripts\python.exe" (
    echo Virtual environment not found. Setting up with uv...
    uv venv .venv
    call .venv\Scripts\activate.bat
    uv pip install -r requirements.txt
) else (
    call .venv\Scripts\activate.bat
)

echo.
echo Starting Web Server on http://127.0.0.1:8000
echo Opening web browser automatically...
start "" "http://127.0.0.1:8000"
python -m uvicorn web.server:app --host 127.0.0.1 --port 8000 --reload
pause

