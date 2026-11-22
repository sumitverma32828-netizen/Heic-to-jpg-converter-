"""Stops any background instance of the HEIC to JPG Converter server."""

import os
import signal
import sys
import subprocess
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
PID_FILE = BASE_DIR / ".server.pid"


def stop_by_pid():
    if PID_FILE.exists():
        try:
            pid = int(PID_FILE.read_text(encoding="utf-8").strip())
            if sys.platform == "win32":
                subprocess.run(["taskkill", "/F", "/PID", str(pid)], capture_output=True)
            else:
                os.kill(pid, signal.SIGTERM)
        except Exception:
            pass
        try:
            PID_FILE.unlink(missing_ok=True)
        except Exception:
            pass


def stop_by_port():
    if sys.platform == "win32":
        try:
            # Kill any lingering process listening on 8000
            out = subprocess.check_output('netstat -aon | findstr :8000 | findstr LISTENING', shell=True, text=True)
            for line in out.strip().splitlines():
                parts = line.strip().split()
                if len(parts) >= 5:
                    pid = parts[-1]
                    subprocess.run(["taskkill", "/F", "/PID", pid], capture_output=True)
        except Exception:
            pass


def main():
    stop_by_pid()
    stop_by_port()
    print("HEIC to JPG Converter server stopped.")


if __name__ == "__main__":
    main()
