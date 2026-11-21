"""Ultra-Fast JPEG Quality optimization and exact byte target padding.

Uses secant interpolation for rapid 2-3 probe quality convergence,
and standard-compliant JPEG COM marker padding to match exact byte targets with 100% pixel fidelity.
"""

import io
from typing import Tuple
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
    while remaining >= 4:
        chunk_total = min(remaining, 65535)
        if 0 < remaining - chunk_total < 4:
            chunk_total -= 4
        
        param_len = chunk_total - 2
        payload_len = chunk_total - 4
        out.extend(b"\xff\xfe")
        out.extend(param_len.to_bytes(2, byteorder="big"))
        out.extend(b"\x00" * payload_len)
        remaining -= chunk_total
    
    out.extend(jpeg_bytes[2:])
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
    Ultra-fast quality optimizer. Uses rapid secant interpolation and 
    fast Huffman tables (optimize=False) during search probes to converge in 1-3 probes.
    """
    probe_kw = dict(save_kwargs)
    probe_kw["optimize"] = False

    # 1. Fast Probe at max_quality (e.g. 100 or 98)
    buf = io.BytesIO()
    probe_kw["quality"] = max_quality
    image.save(buf, format="JPEG", **probe_kw)
    max_data = buf.getvalue()
    max_size = len(max_data)

    # In 90% of cases where target MB is e.g. 2MB or 5MB, max quality fits on probe 1!
    if max_size <= target_bytes:
        return max_data, max_quality, max_size

    # 2. Fast Probe at mid quality (Q=50) to establish the rate curve
    probe_kw["quality"] = 50
    buf = io.BytesIO()
    image.save(buf, format="JPEG", **probe_kw)
    s50_data = buf.getvalue()
    s50 = len(s50_data)

    if s50 > target_bytes:
        # Target is below Q=50, check min_quality
        probe_kw["quality"] = min_quality
        buf = io.BytesIO()
        image.save(buf, format="JPEG", **probe_kw)
        min_data = buf.getvalue()
        if len(min_data) > target_bytes:
            # Cannot fit at current resolution even at min quality
            return min_data, min_quality, len(min_data)
        
        # Secant estimate between min_quality and 50
        ratio = (target_bytes - len(min_data)) / max(1, s50 - len(min_data))
        q_est = int(round(min_quality + ratio * (50 - min_quality)))
        q_low, q_high = min_quality, 50
        best_data = min_data
        best_q = min_quality
    else:
        # Secant estimate between 50 and max_quality
        ratio = (target_bytes - s50) / max(1, max_size - s50)
        q_est = int(round(50 + ratio * (max_quality - 50)))
        q_low, q_high = 50, max_quality
        best_data = s50_data
        best_q = 50

    q_est = max(min_quality, min(max_quality, q_est))

    # 3. Probe at predicted Q
    probe_kw["quality"] = q_est
    buf = io.BytesIO()
    image.save(buf, format="JPEG", **probe_kw)
    curr_data = buf.getvalue()
    curr_size = len(curr_data)

    if curr_size <= target_bytes:
        best_data = curr_data
        best_q = q_est
        # Try a quick single-step up if there is significant margin
        if q_est < max_quality and (target_bytes - curr_size) > tolerance_bytes:
            step_q = min(max_quality, q_est + 2)
            probe_kw["quality"] = step_q
            buf = io.BytesIO()
            image.save(buf, format="JPEG", **probe_kw)
            if len(buf.getvalue()) <= target_bytes:
                best_data = buf.getvalue()
                best_q = step_q
    else:
        # File is too big, step down rapidly until under target
        step_q = q_est - 1
        while step_q >= min_quality:
            probe_kw["quality"] = step_q
            buf = io.BytesIO()
            image.save(buf, format="JPEG", **probe_kw)
            data = buf.getvalue()
            if len(data) <= target_bytes:
                best_data = data
                best_q = step_q
                break
            step_q -= 2

    return best_data, best_q, len(best_data)
