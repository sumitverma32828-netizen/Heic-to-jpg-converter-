"""FastAPI Web Server for HEIC to JPG Converter with High-Volume Batch Support."""

import io
import os
import time
import uuid
import zipfile
import zipstream
from collections import OrderedDict
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Optional, List
from pathlib import Path
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Body
from fastapi.responses import HTMLResponse, StreamingResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from core.converter import convert_heic_to_jpg, ConversionResult

app = FastAPI(
    title="HEIC to JPG High-Quality Converter",
    description="High-throughput batch conversion of HEIC images to high-fidelity JPG.",
    version="1.1.0"
)

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"

# Thread pool for CPU-bound image encoding/decoding (libheif/libjpeg release the GIL)
CPU_CORES = os.cpu_count() or 4
MAX_WORKERS = min(16, max(4, CPU_CORES))
BATCH_EXECUTOR = ThreadPoolExecutor(max_workers=MAX_WORKERS)

# Memory-safe LRU Storage for converted files (max 1000 files in memory)
MAX_TEMP_ITEMS = 1000
TEMP_STORAGE = OrderedDict()

def store_converted_file(file_id: str, filename: str, data: bytes):
    """Store converted file in memory with LRU eviction."""
    if len(TEMP_STORAGE) >= MAX_TEMP_ITEMS:
        TEMP_STORAGE.popitem(last=False)  # Remove oldest item
    TEMP_STORAGE[file_id] = {
        "filename": filename,
        "data": data,
        "timestamp": time.time()
    }

# Ensure static directories exist
STATIC_DIR.mkdir(parents=True, exist_ok=True)
(STATIC_DIR / "css").mkdir(parents=True, exist_ok=True)
(STATIC_DIR / "js").mkdir(parents=True, exist_ok=True)

app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


@app.get("/", response_class=HTMLResponse)
async def serve_index():
    index_file = STATIC_DIR / "index.html"
    if not index_file.exists():
        raise HTTPException(status_code=404, detail="Frontend index.html not found.")
    with open(index_file, "r", encoding="utf-8") as f:
        return HTMLResponse(content=f.read())


@app.get("/api/health")
async def health_check():
    return {
        "status": "ok",
        "service": "HEIC to JPG Converter",
        "version": "1.1.0",
        "available_workers": MAX_WORKERS,
        "cached_files": len(TEMP_STORAGE)
    }


@app.post("/api/convert")
async def api_convert_single(
    file: UploadFile = File(...),
    mode: str = Form("target_size"),
    target_mb: Optional[float] = Form(None),
    target_kb: Optional[float] = Form(None),
    exact_bytes: bool = Form(True),
    quality: Optional[int] = Form(None),
    chroma_subsampling: int = Form(0),
    preserve_exif: bool = Form(True),
    preserve_icc: bool = Form(True)
):
    try:
        content = await file.read()
        orig_filename = Path(file.filename).stem

        chosen_target_mb = None
        if mode == "lossless":
            chosen_target_mb = None
            quality = quality or 98
        elif mode == "match_original":
            chosen_target_mb = len(content) / (1024 * 1024)
        elif mode == "target_size":
            if target_kb is not None and target_kb > 0:
                chosen_target_mb = target_kb / 1024.0
            elif target_mb is not None and target_mb > 0:
                chosen_target_mb = target_mb
            else:
                chosen_target_mb = 2.0

        result: ConversionResult = convert_heic_to_jpg(
            content,
            target_mb=chosen_target_mb,
            exact_bytes=exact_bytes if mode != "lossless" else False,
            quality=quality,
            chroma_subsampling=chroma_subsampling,
            preserve_exif=preserve_exif,
            preserve_icc=preserve_icc
        )

        file_id = str(uuid.uuid4())
        out_filename = f"{orig_filename}.jpg"
        store_converted_file(file_id, out_filename, result.data)

        return JSONResponse({
            "success": True,
            "file_id": file_id,
            "filename": out_filename,
            "original_filename": file.filename,
            "original_bytes": result.original_bytes,
            "final_bytes": result.final_bytes,
            "original_mb": round(result.original_mb, 3),
            "final_mb": round(result.final_mb, 3),
            "target_mb": round(result.target_mb, 3) if result.target_mb else None,
            "quality_used": result.quality_used,
            "padded_bytes": result.padded_bytes,
            "is_exact_match": result.is_exact_match,
            "width": result.width,
            "height": result.height,
            "scaling_factor": round(result.scaling_factor, 2),
            "exif_preserved": result.exif_preserved,
            "icc_preserved": result.icc_preserved,
            "download_url": f"/api/download/{file_id}"
        })

    except Exception as e:
        return JSONResponse(status_code=400, content={"success": False, "error": str(e)})


@app.get("/api/download/{file_id}")
async def download_converted_file(file_id: str):
    item = TEMP_STORAGE.get(file_id)
    if not item:
        raise HTTPException(status_code=404, detail="File not found or expired.")

    return StreamingResponse(
        io.BytesIO(item["data"]),
        media_type="image/jpeg",
        headers={"Content-Disposition": f'attachment; filename="{item["filename"]}"'}
    )


class ZipDownloadRequest(BaseModel):
    file_ids: List[str]


@app.post("/api/download-all-zip")
async def download_all_converted_zip(req: ZipDownloadRequest):
    """Stream a ZIP of already-converted files directly — no buffering wait."""
    if not req.file_ids:
        raise HTTPException(status_code=400, detail="No file IDs specified.")

    # Collect valid items (fast dict lookups)
    items = [TEMP_STORAGE[fid] for fid in req.file_ids if fid in TEMP_STORAGE]
    if not items:
        raise HTTPException(status_code=404, detail="No files found.")

    # zipstream-ng streams each file chunk-by-chunk — browser starts DL immediately
    zs = zipstream.ZipStream(sized=True)
    for item in items:
        zs.add(item["data"], arcname=item["filename"], size=len(item["data"]))

    # Compute exact ZIP size for Content-Length (enables instant progress bar in browser)
    total_size = len(zs)

    return StreamingResponse(
        iter(zs),
        media_type="application/zip",
        headers={
            "Content-Disposition": 'attachment; filename="converted_heic_images.zip"',
            "Content-Length": str(total_size),
        }
    )


def _convert_worker(
    filename: str,
    content: bytes,
    mode: str,
    target_mb: Optional[float],
    exact_bytes: bool,
    quality: Optional[int],
    chroma_subsampling: int,
    preserve_exif: bool,
    preserve_icc: bool
):
    """Worker function for concurrent thread pool execution."""
    stem = Path(filename).stem
    chosen_target_mb = None
    eff_quality = quality

    if mode == "lossless":
        chosen_target_mb = None
        eff_quality = quality or 98
    elif mode == "match_original":
        chosen_target_mb = len(content) / (1024 * 1024)
    else:
        chosen_target_mb = target_mb

    res = convert_heic_to_jpg(
        content,
        target_mb=chosen_target_mb,
        exact_bytes=exact_bytes if mode != "lossless" else False,
        quality=eff_quality,
        chroma_subsampling=chroma_subsampling,
        preserve_exif=preserve_exif,
        preserve_icc=preserve_icc
    )
    return f"{stem}.jpg", res.data


@app.post("/api/convert-batch")
async def api_convert_batch(
    files: List[UploadFile] = File(...),
    mode: str = Form("target_size"),
    target_mb: Optional[float] = Form(None),
    target_kb: Optional[float] = Form(None),
    exact_bytes: bool = Form(True),
    quality: Optional[int] = Form(None),
    chroma_subsampling: int = Form(0),
    preserve_exif: bool = Form(True),
    preserve_icc: bool = Form(True)
):
    """Convert multiple HEIC files in parallel across CPU cores and return a ZIP file."""
    if not files:
        raise HTTPException(status_code=400, detail="No files provided.")

    resolved_target_mb = None
    if target_kb is not None and target_kb > 0:
        resolved_target_mb = target_kb / 1024.0
    elif target_mb is not None and target_mb > 0:
        resolved_target_mb = target_mb
    else:
        resolved_target_mb = 2.0

    # Read all uploaded file contents into memory
    tasks_data = []
    for f in files:
        data = await f.read()
        tasks_data.append((f.filename, data))

    # Parallel conversion across all available CPU cores
    futures = []
    for filename, content in tasks_data:
        f = BATCH_EXECUTOR.submit(
            _convert_worker,
            filename,
            content,
            mode,
            resolved_target_mb,
            exact_bytes,
            quality,
            chroma_subsampling,
            preserve_exif,
            preserve_icc
        )
        futures.append(f)

    zip_buffer = io.BytesIO()
    with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_STORED) as zip_file:
        for future in as_completed(futures):
            try:
                out_name, data = future.result()
                zip_file.writestr(out_name, data)
            except Exception:
                continue

    zip_buffer.seek(0)
    return StreamingResponse(
        zip_buffer,
        media_type="application/zip",
        headers={"Content-Disposition": 'attachment; filename="converted_heic_images.zip"'}
    )
