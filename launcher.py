"""1-Click Launcher for HEIC to JPG Converter.
Runs silently in background (no CMD black box) and opens default browser.
"""

import os
import sys
import time
import urllib.request
import webbrowser
import subprocess
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
URL = "http://127.0.0.1:8000"
HEALTH_URL = f"{URL}/api/health"
PID_FILE = BASE_DIR / ".server.pid"


def is_server_running() -> bool:
    try:
        req = urllib.request.Request(HEALTH_URL, headers={"User-Agent": "HEIC-Launcher"})
        with urllib.request.urlopen(req, timeout=1.0) as resp:
            return resp.status == 200
    except Exception:
        return False


def start_server():
    pythonw = BASE_DIR / ".venv" / "Scripts" / "pythonw.exe"
    if not pythonw.exists():
        pythonw = Path(sys.executable).parent / "pythonw.exe"
    if not pythonw.exists():
        pythonw = Path(sys.executable)

    flags = subprocess.CREATE_NO_WINDOW if sys.platform == "win32" else 0
    cmd = [
        str(pythonw),
        "-m",
        "uvicorn",
        "web.server:app",
        "--host",
        "127.0.0.1",
        "--port",
        "8000"
    ]

    proc = subprocess.Popen(
        cmd,
        cwd=str(BASE_DIR),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        creationflags=flags
    )

    try:
        PID_FILE.write_text(str(proc.pid), encoding="utf-8")
    except Exception:
        pass


def main():
    if not is_server_running():
        start_server()
        for _ in range(50):
            if is_server_running():
                break
            time.sleep(0.1)

    webbrowser.open(URL)


if __name__ == "__main__":
    main()
