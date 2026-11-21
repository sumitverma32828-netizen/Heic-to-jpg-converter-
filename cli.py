"""Command Line Interface for High-Performance Batch HEIC to JPG Converter.

Usage:
  # Single photo:
  python cli.py photo.heic -o photo.jpg --target-mb 2.0 --exact

  # Batch convert an entire folder with multi-threaded parallel processing:
  python cli.py ./photos/ -o ./converted/ --target-mb 2.0 --exact --workers 12
"""

import os
import sys
import time
import argparse
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed
from core.converter import convert_heic_to_jpg, ConversionResult

SUPPORTED_EXTENSIONS = {".heic", ".heif", ".HEIC", ".HEIF"}

def format_size(num_bytes: int) -> str:
    """Format bytes into readable KB/MB string."""
    if num_bytes >= 1024 * 1024:
        return f"{num_bytes / (1024 * 1024):.2f} MB"
    return f"{num_bytes / 1024:.1f} KB"

def convert_task(item_tuple):
    src, dst, target_mb, exact_bytes, quality, chroma_sub, preserve_exif, match_orig = item_tuple
    try:
        eff_target = target_mb
        if match_orig and eff_target is None:
            eff_target = src.stat().st_size / (1024 * 1024)

        res = convert_heic_to_jpg(
            src,
            target_mb=eff_target,
            exact_bytes=exact_bytes,
            quality=quality,
            chroma_subsampling=chroma_sub,
            preserve_exif=preserve_exif,
            preserve_icc=True
        )

        dst.parent.mkdir(parents=True, exist_ok=True)
        with open(dst, "wb") as f:
            f.write(res.data)

        return True, src.name, dst.name, res, None
    except Exception as e:
        return False, src.name, dst.name, None, str(e)

def main():
    cpu_cores = os.cpu_count() or 4
    parser = argparse.ArgumentParser(
        description="High-Speed Parallel HEIC to JPG Converter with Exact MB Target Sizing",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  # Convert hundreds of HEIC photos in parallel across 12 CPU cores:
  python cli.py ./my_photos/ -o ./converted_jpg/ --target-mb 2.0 --exact

  # Maximum visual quality (Q=98, 4:4:4 chroma, EXIF preserved):
  python cli.py photo.heic -o photo.jpg

  # Batch match original file sizes:
  python cli.py ./my_photos/ -o ./converted_jpg/ --match-original --exact
        """
    )

    parser.add_argument("input", type=str, help="Input HEIC file or directory of HEIC files")
    parser.add_argument("-o", "--output", type=str, default=None, help="Output JPG file or directory")
    parser.add_argument("--target-mb", type=float, default=None, help="Target file size in Megabytes (e.g. 2.0)")
    parser.add_argument("--exact", action="store_true", help="Match target MB exactly down to the byte using standard JPEG comments")
    parser.add_argument("--quality", type=str, default=None, help="Fixed JPEG quality: 1-100 or 'max'")
    parser.add_argument("--match-original", action="store_true", help="Match output size to the original HEIC file size")
    parser.add_argument("--no-exif", action="store_true", help="Strip EXIF metadata")
    parser.add_argument("--subsampling", choices=["444", "422", "420"], default="444",
                        help="Chroma subsampling: 444 (sharpest, default), 422, or 420")
    parser.add_argument("--workers", type=int, default=min(16, max(4, cpu_cores)),
                        help=f"Number of parallel conversion worker threads (default: {min(16, max(4, cpu_cores))})")

    args = parser.parse_args()

    input_path = Path(args.input)
    if not input_path.exists():
        print(f"Error: Input path '{input_path}' does not exist.", file=sys.stderr)
        sys.exit(1)

    subsampling_map = {"444": 0, "422": 1, "420": 2}
    chroma_sub = subsampling_map[args.subsampling]

    quality_val = None
    if args.quality:
        if args.quality.lower() == "max":
            quality_val = 100
        else:
            try:
                quality_val = int(args.quality)
            except ValueError:
                print("Error: --quality must be an integer (1-100) or 'max'.", file=sys.stderr)
                sys.exit(1)

    files_to_process = []
    if input_path.is_file():
        out = Path(args.output) if args.output else input_path.with_suffix(".jpg")
        files_to_process.append((
            input_path, out, args.target_mb, args.exact, quality_val,
            chroma_sub, not args.no_exif, args.match_original
        ))
    else:
        out_dir = Path(args.output) if args.output else input_path / "converted_jpg"
        for item in input_path.rglob("*"):
            if item.suffix in SUPPORTED_EXTENSIONS and item.is_file():
                rel = item.relative_to(input_path)
                target_out = (out_dir / rel).with_suffix(".jpg")
                files_to_process.append((
                    item, target_out, args.target_mb, args.exact, quality_val,
                    chroma_sub, not args.no_exif, args.match_original
                ))

    total = len(files_to_process)
    if total == 0:
        print(f"No HEIC/HEIF files found in '{input_path}'.")
        sys.exit(0)

    print(f"\n=======================================================")
    print(f"  HEIC -> High-Performance Multi-Core Batch Converter")
    print(f"  Files queued:       {total}")
    print(f"  Parallel workers:   {args.workers} threads ({cpu_cores} CPU cores available)")
    if args.target_mb:
        mode_str = f"Target MB: {args.target_mb} MB" + (" (EXACT byte match enabled)" if args.exact else " (Max quality <= target)")
        print(f"  Mode:               {mode_str}")
    elif args.match_original:
        print(f"  Mode:               Match original HEIC size" + (" (EXACT byte match enabled)" if args.exact else ""))
    else:
        print(f"  Mode:               Visually Lossless (Quality: {quality_val or 98}, Chroma: {args.subsampling})")
    print(f"=======================================================\n")

    start_time = time.time()
    completed = 0
    success_count = 0
    errors = []

    with ThreadPoolExecutor(max_workers=args.workers) as executor:
        futures = [executor.submit(convert_task, item) for item in files_to_process]
        for f in as_completed(futures):
            ok, src_name, dst_name, res, err = f.result()
            completed += 1
            if ok:
                success_count += 1
                exact_tag = " [EXACT MATCH]" if res.is_exact_match else ""
                print(f"[{completed}/{total}] ✓ {src_name} -> {dst_name} ({format_size(res.final_bytes)}, Q={res.quality_used}){exact_tag}")
            else:
                errors.append((src_name, err))
                print(f"[{completed}/{total}] ✗ {src_name} FAILED: {err}", file=sys.stderr)

    elapsed = time.time() - start_time
    speed = (total / elapsed) if elapsed > 0 else 0

    print(f"\n-------------------------------------------------------")
    print(f"  Batch Complete in {elapsed:.2f} seconds ({speed:.1f} files/sec)")
    print(f"  Successful: {success_count}/{total}")
    if errors:
        print(f"  Failed:     {len(errors)}/{total}")
    print(f"-------------------------------------------------------\n")

if __name__ == "__main__":
    main()
