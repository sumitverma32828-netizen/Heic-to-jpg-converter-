Write-Host "========================================================" -ForegroundColor Cyan
Write-Host "  Starting HEIC to JPG High-Fidelity Web Application... " -ForegroundColor Cyan
Write-Host "========================================================" -ForegroundColor Cyan

Set-Location $PSScriptRoot

if (-not (Test-Path ".venv\Scripts\python.exe")) {
    Write-Host "Setting up Python virtual environment..." -ForegroundColor Yellow
    uv venv .venv
    & .\.venv\Scripts\Activate.ps1
    uv pip install -r requirements.txt
} else {
    & .\.venv\Scripts\Activate.ps1
}

Write-Host "Starting Web Server at http://127.0.0.1:8000" -ForegroundColor Green
Start-Process "http://127.0.0.1:8000"
& .\.venv\Scripts\python.exe -m uvicorn web.server:app --host 127.0.0.1 --port 8000 --reload

