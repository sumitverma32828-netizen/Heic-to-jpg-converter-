"""Command Line Interface for HEIC to JPG Converter.

Usage:
  python cli.py input.heic -o output.jpg
  python cli.py input.heic --target-mb 2.0 --exact
  python cli.py ./photos/ -o ./converted/ --target-mb 1.5
  python cli.py input.heic --quality max
"""

import sys
import argparse
from pathlib import Path
from core.converter import convert_heic_to_jpg, ConversionResult

SUPPORTED_EXTENSIONS = {".heic", ".heif", ".HEIC", ".HEIF"}

def format_size(num_bytes: int) -> str:
    """Format bytes into readable KB/MB string."""
    if num_bytes >= 1024 * 1024:
        return f"{num_bytes / (1024 * 1024):.2f} MB"
    return f"{num_bytes / 1024:.1f} KB"

def process_file(
    input_path: Path,
    output_path: Path,
    target_mb: float = None,
    exact_bytes: bool = False,
    quality: int = None,
    chroma_subsampling: int = 0,
    preserve_exif: bool = True,
    preserve_icc: bool = True,
    match_original: bool = False
) -> ConversionResult:
    """Convert a single file with designated options."""
    if match_original and target_mb is None:
        target_mb = input_path.stat().st_size / (1024 * 1024)

    result = convert_heic_to_jpg(
        input_path,
        target_mb=target_mb,
        exact_bytes=exact_bytes,
        quality=quality,
        chroma_subsampling=chroma_subsampling,
        preserve_exif=preserve_exif,
        preserve_icc=preserve_icc
    )

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "wb") as f:
        f.write(result.data)

    return result

def main():
    parser = argparse.ArgumentParser(
        description="High-Quality HEIC to JPG Converter with Exact MB Target Sizing",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  # Visually lossless conversion (Q=98, 4:4:4 chroma, EXIF preserved):
  python cli.py photo.heic -o photo.jpg

  # Target 2.0 MB maximum with optimal visual quality:
  python cli.py photo.heic -o photo.jpg --target-mb 2.0

  # Target EXACTLY 2.000 MB down to the byte (zero visual loss padding):
  python cli.py photo.heic -o photo.jpg --target-mb 2.0 --exact

  # Match original HEIC file size:
  python cli.py photo.heic -o photo.jpg --match-original --exact

  # Batch convert an entire folder of photos into 'converted/':
  python cli.py ./photos/ -o ./converted/ --target-mb 2.5
        """
    )

    parser.add_argument("input", type=str, help="Input HEIC file or directory of HEIC files")
    parser.add_argument("-o", "--output", type=str, default=None, help="Output JPG file or directory")
    parser.add_argument("--target-mb", type=float, default=None, help="Target file size in Megabytes (e.g. 2.0)")
    parser.add_argument("--exact", action="store_true", help="Match target MB exactly down to the byte using standard JPEG comments")
    parser.add_argument("--quality", type=str, default=None, help="Fixed JPEG quality: 1-100 or 'max' (default: 98 or auto-optimized for target size)")
    parser.add_argument("--match-original", action="store_true", help="Match output size to the original HEIC file size")
    parser.add_argument("--no-exif", action="store_true", help="Strip EXIF metadata (default is to preserve EXIF)")
    parser.add_argument("--subsampling", choices=["444", "422", "420"], default="444",
                        help="Chroma subsampling: 444 (highest sharpness, default), 422, or 420")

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
        files_to_process.append((input_path, out))
    else:
        out_dir = Path(args.output) if args.output else input_path / "converted_jpg"
        for item in input_path.rglob("*"):
            if item.suffix in SUPPORTED_EXTENSIONS and item.is_file():
                rel = item.relative_to(input_path)
                target_out = (out_dir / rel).with_suffix(".jpg")
                files_to_process.append((item, target_out))

    if not files_to_process:
        print(f"No HEIC/HEIF files found in '{input_path}'.")
        sys.exit(0)

    print(f"\n=======================================================")
    print(f"  HEIC -> High-Fidelity JPG Converter")
    print(f"  Files to convert: {len(files_to_process)}")
    if args.target_mb:
        mode_str = f"Target MB: {args.target_mb} MB" + (" (EXACT byte match enabled)" if args.exact else " (Max quality <= target)")
        print(f"  Mode: {mode_str}")
    elif args.match_original:
        print(f"  Mode: Match original HEIC size" + (" (EXACT byte match enabled)" if args.exact else ""))
    else:
        print(f"  Mode: Visually Lossless (Quality: {quality_val or 98}, Chroma: {args.subsampling})")
    print(f"=======================================================\n")

    success_count = 0
    for idx, (src, dst) in enumerate(files_to_process, 1):
        print(f"[{idx}/{len(files_to_process)}] Converting {src.name}...")
        try:
            res = process_file(
                src,
                dst,
                target_mb=args.target_mb,
                exact_bytes=args.exact,
                quality=quality_val,
                chroma_subsampling=chroma_sub,
                preserve_exif=not args.no_exif,
                preserve_icc=True,
                match_original=args.match_original
            )
            exact_tag = " [EXACT MATCH]" if res.is_exact_match else ""
            print(f"    -> Saved: {dst.name}")
            print(f"    -> Size: {format_size(res.original_bytes)} -> {format_size(res.final_bytes)} ({res.final_bytes:,} bytes){exact_tag}")
            print(f"    -> Quality: Q={res.quality_used} | Res: {res.width}x{res.height} | EXIF: {'Yes' if res.exif_preserved else 'No'}")
            if res.padded_bytes > 0:
                print(f"    -> Non-destructive byte padding: +{res.padded_bytes:,} bytes")
            print()
            success_count += 1
        except Exception as e:
            print(f"    [ERROR] Failed to convert {src.name}: {e}\n", file=sys.stderr)

    print(f"Finished: {success_count}/{len(files_to_process)} converted successfully.\n")

if __name__ == "__main__":
    main()
