"""JPEG Quality optimization and exact byte target padding.

Provides binary-search optimization to maximize visual quality under target MB limits,
and standard-compliant JPEG COM marker padding to achieve exact byte targets without
modifying any decoded pixel data.
"""

import io
from typing import Tuple, Optional, Callable
from PIL import Image

def pad_jpeg_to_exact_bytes(jpeg_bytes: bytes, target_bytes: int) -> bytes:
    """
    Pad a JPEG byte sequence to match the EXACT requested byte count using standard
    JPEG COM (Comment) segments (0xFF 0xFE).
    
    Standard JPEG viewers and decoders parse COM segments as metadata comments
    without impacting image pixels, color rendering, or visual quality.
    """
    current_len = len(jpeg_bytes)
    if current_len == target_bytes:
        return jpeg_bytes
    if current_len > target_bytes:
        raise ValueError(f"Current JPEG size ({current_len} bytes) already exceeds target ({target_bytes} bytes).")
    
    if len(jpeg_bytes) < 2 or jpeg_bytes[:2] != b"\xff\xd8":
        raise ValueError("Invalid JPEG: Missing SOI (Start of Image) marker (0xFF 0xD8).")
    
    diff = target_bytes - current_len
    out = bytearray(jpeg_bytes[:2])
    remaining = diff
    
    # Each JPEG COM segment has:
    # 2 bytes marker (0xFF, 0xFE)
    # 2 bytes big-endian length (L), where L includes the 2 length bytes
    # L - 2 bytes payload
    # Minimum COM segment size is 4 bytes (L = 4, payload = 2 bytes).
    # Maximum segment length is 65535 bytes (payload = 65533 bytes).
    while remaining >= 4:
        chunk_len = min(remaining, 65535)
        # Avoid leaving a remainder of 1, 2, or 3 bytes, which cannot form a standalone COM segment
        if 0 < remaining - chunk_len < 4:
            chunk_len -= 4
        
        payload_len = chunk_len - 4
        out.extend(b"\xff\xfe")
        out.extend(chunk_len.to_bytes(2, byteorder="big"))
        out.extend(b"\x00" * payload_len)
        remaining -= chunk_len
    
    out.extend(jpeg_bytes[2:])
    
    # If a tiny remainder of 1-3 bytes remains, pad at the end of the file
    # (after EOI 0xFF 0xD9, standard decoders gracefully ignore trailing bytes)
    if remaining > 0:
        out.extend(b"\x00" * remaining)
        
    return bytes(out)


def binary_search_jpeg_quality(
    image: Image.Image,
    target_bytes: int,
    save_kwargs: dict,
    min_quality: int = 1,
    max_quality: int = 100,
    tolerance_bytes: int = 512
) -> Tuple[bytes, int, int]:
    """
    Binary search through JPEG quality levels to find the highest quality setting
    whose output size is less than or equal to target_bytes (or within tolerance).
    
    Returns:
        (compressed_bytes, quality_used, final_size)
    """
    # First, test at max_quality (e.g. 98 or 100)
    best_bytes = None
    best_quality = max_quality
    
    buf = io.BytesIO()
    kw = dict(save_kwargs)
    kw["quality"] = max_quality
    image.save(buf, format="JPEG", **kw)
    max_data = buf.getvalue()
    
    if len(max_data) <= target_bytes:
        return max_data, max_quality, len(max_data)
    
    # Also test min_quality to see if image is too large even at minimum quality
    buf = io.BytesIO()
    kw["quality"] = min_quality
    image.save(buf, format="JPEG", **kw)
    min_data = buf.getvalue()
    
    if len(min_data) > target_bytes:
        # Cannot fit at current resolution even at minimum quality
        return min_data, min_quality, len(min_data)
    
    low = min_quality
    high = max_quality
    best_bytes = min_data
    best_quality = min_quality
    
    while low <= high:
        mid = (low + high) // 2
        buf = io.BytesIO()
        kw["quality"] = mid
        image.save(buf, format="JPEG", **kw)
        data = buf.getvalue()
        size = len(data)
        
        if size <= target_bytes:
            best_bytes = data
            best_quality = mid
            # Try to push quality higher
            low = mid + 1
        else:
            # File is too big, need lower quality
            high = mid - 1
            
    return best_bytes, best_quality, len(best_bytes)
