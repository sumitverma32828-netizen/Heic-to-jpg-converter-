# High-Fidelity HEIC to JPG Converter (Exact MB Target)

A high-performance Python and Web-based tool to convert Apple HEIC / HEIF images into standard JPGs **in exact MB** without compromising image quality, color vibrance, or camera metadata.

---

## 🌟 Key Features

1. **Exact MB File Size Matching**
   - **Binary Search Quality Optimization**: Pinpoints the exact mathematical JPEG quality factor $Q \in [1, 100]$ to maximize visual fidelity within your target file size limit.
   - **Zero-Loss Exact Byte Padding**: Uses standard-compliant JPEG `COM` (Comment) segments to match your requested file size *down to the exact byte* without altering a single pixel or degrading compression quality.
2. **Lossless Visual Quality Preservation**
   - **4:4:4 Chroma Subsampling (`subsampling=0`)**: Eliminates color downsampling and edge blur common in standard JPEG conversions.
   - **Display P3 & Wide Gamut Color Management**: Preserves Apple color profiles (Display P3) to prevent desaturated, dull, or washed-out images.
   - **Full EXIF Preservation**: Retains camera lens details, aperture, ISO, exposure, GPS coordinates, capture date, and correct orientation.
3. **Dual Interfaces**
   - **Interactive Web App**: Modern, responsive drag-and-drop web UI with instant single-file download and batch ZIP downloads.
   - **CLI Tool (`cli.py`)**: Powerful script for single-file and recursive batch directory conversions.

---

## 🚀 Quick Start (Use Anytime)

### 1. Launch from Desktop or Start Menu (Instant 1-Click)

A desktop shortcut and Start Menu shortcut have been installed:
- **Desktop**: Double-click **"HEIC to JPG Converter"** on your Desktop.
- **Start Menu**: Press the Windows Key, type **"HEIC"**, and press Enter.
- **Project Folder**: Double-click [`Launch HEIC Converter.bat`](file:///d:/projects/new-project/Launch%20HEIC%20Converter.bat).

> 💡 **Silent background start**: Starts instantly without opening an annoying black CMD terminal window, then automatically opens `http://127.0.0.1:8000` in your browser. If already running, it opens the browser tab immediately.

### 2. Auto-Start with Windows (Optional)
If you want the converter to always be ready in the background without needing to start it:
- Double-click [`enable_autostart.bat`](file:///d:/projects/new-project/enable_autostart.bat)
- To remove auto-start later, double-click [`disable_autostart.bat`](file:///d:/projects/new-project/disable_autostart.bat)

### 3. Stop Background Server
- Double-click [`stop.bat`](file:///d:/projects/new-project/stop.bat) to stop any running server instance.

---

### 2. Command Line Interface (CLI)

The CLI tool supports single images, target file sizes, and entire folders.

#### Convert at Maximum Visual Quality (Visually Lossless)
```bash
.\.venv\Scripts\python cli.py photo.heic -o photo.jpg
```

#### Convert to an Exact Target Size (e.g., 2.0 MB)
```bash
# Finds highest visual quality under 2.0 MB and pads to match exact byte count:
.\.venv\Scripts\python cli.py photo.heic -o photo.jpg --target-mb 2.0 --exact

# Target 1.5 MB without padding (pure compression):
.\.venv\Scripts\python cli.py photo.heic -o photo.jpg --target-mb 1.5
```

#### Match Original HEIC File Size
```bash
.\.venv\Scripts\python cli.py photo.heic -o photo.jpg --match-original --exact
```

#### Batch Convert an Entire Folder
```bash
.\.venv\Scripts\python cli.py ./my_heic_photos/ -o ./converted_jpg/ --target-mb 2.0
```

#### CLI Options Reference
| Flag | Description | Default |
|------|-------------|---------|
| `input` | Path to `.heic` file or directory | *Required* |
| `-o`, `--output` | Output `.jpg` file or destination folder | Same name as input |
| `--target-mb` | Desired output size in Megabytes (e.g. `2.5`) | `None` (auto max) |
| `--exact` | Pad to exact byte count using standard JPEG comments | `False` |
| `--quality` | Explicit quality `1-100` or `max` | `98` / auto-optimized |
| `--match-original` | Match output size to original HEIC size | `False` |
| `--subsampling` | Chroma subsampling: `444` (sharpest), `422`, `420` | `444` |
| `--no-exif` | Strip camera/lens EXIF metadata | Retains EXIF |

---

## 🛠️ How Exact MB Size Matching Works

```
                                      [ Input HEIC ]
                                             │
                       ┌─────────────────────┴─────────────────────┐
                       ▼                                           ▼
            [ Max Quality Mode ]                          [ Target MB Mode ]
             Q=98, 4:4:4 Chroma                                    │
          Color Profile + EXIF preserved             [ Binary Search Quality Q ]
                       │                                    (Q in 1..100)
                       │                                           │
                       │                                           ▼
                       │                             Is Size <= Target MB?
                       │                                    │            │
                       │                                 Yes│            │No (File too big at Q=1)
                       │                                    ▼            ▼
                       │                       [ Pad COM marker ]   [ Lanczos Resize ]
                       │                       (Exact byte match)        │
                       └─────────────────────┬───────────────────────────┘
                                             ▼
                                     [ Valid JPEG ]
                               (Exact MB, Zero Visual Loss)
```

1. **Binary Search**: Searches the quality space (1–100) to find the highest possible JPEG quality factor that fits within the target bytes.
2. **Safe Padding via COM Marker**: Standard JPEG file format specifies Comment segments (`0xFF 0xFE`). By placing safe padding bytes inside the comment structure, the resulting file on disk matches your exact byte count requirement down to 1 byte, while standard decoders display the unadulterated high-quality image without artifacts.

---

## 🧪 Testing & Validation

Run unit tests:
```bash
.\.venv\Scripts\python -m unittest tests/test_converter.py
```
All unit tests verify:
- HEIC decoding & format detection
- Lossless visual conversion
- Binary search target size convergence
- Byte-accurate COM padding
- RGBA transparency handling & color fidelity
