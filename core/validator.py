"""File format validation and header detection for HEIC/HEIF images."""

import io
from typing import Tuple, Optional

# Standard HEIF/HEIC major and compatible brand signatures
HEIF_BRANDS = {
    b"heic", b"heix", b"hevc", b"hevx",
    b"heim", b"heis", b"hevm", b"hevs",
    b"mif1", b"msf1", b"ftyp"
}

def is_heic_or_heif(data: bytes) -> bool:
    """Check if the provided byte sequence contains a HEIF/HEIC ftyp box."""
    if len(data) < 12:
        return False
    # Check for ISO Base Media File Format box structure: [4-byte length][4-byte 'ftyp'][4-byte brand]
    if data[4:8] == b"ftyp":
        major_brand = data[8:12].lower()
        if major_brand in HEIF_BRANDS:
            return True
        # Check compatible brands in the rest of the ftyp box
        ftyp_len = int.from_bytes(data[0:4], byteorder="big")
        box_limit = min(ftyp_len, len(data))
        for offset in range(16, box_limit, 4):
            brand = data[offset:offset+4].lower()
            if brand in HEIF_BRANDS:
                return True
    return False

def inspect_image_header(data: bytes) -> dict:
    """Extract format identification and initial bytes from image header."""
    is_heic = is_heic_or_heif(data)
    first_bytes_hex = data[:16].hex(" ") if len(data) >= 16 else ""
    return {
        "is_heic": is_heic,
        "byte_count": len(data),
        "header_hex": first_bytes_hex
    }

