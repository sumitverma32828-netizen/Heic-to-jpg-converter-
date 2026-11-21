"""Unit tests for HEIC to JPG conversion, quality optimization, and exact byte padding."""

import io
import unittest
from pathlib import Path
from PIL import Image, ImageDraw
import pillow_heif

from core.converter import convert_heic_to_jpg, load_image_with_metadata
from core.optimizer import pad_jpeg_to_exact_bytes, binary_search_jpeg_quality
from core.validator import is_heic_or_heif

pillow_heif.register_heif_opener()

class TestConverter(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Create a sample HEIF image in memory and on disk for testing
        cls.test_dir = Path("tests/fixtures")
        cls.test_dir.mkdir(parents=True, exist_ok=True)
        cls.sample_heic_path = cls.test_dir / "sample.heic"

        # Generate a colorful pattern image with details
        img = Image.new("RGB", (600, 400), color=(40, 80, 160))
        draw = ImageDraw.Draw(img)
        for i in range(0, 600, 20):
            draw.line([(i, 0), (600 - i, 400)], fill=(200, 100 + (i % 155), 50), width=2)
            draw.rectangle([i, i % 300, i + 30, (i % 300) + 30], fill=(i % 256, 200, 150))
        
        # Save as HEIF
        img.save(cls.sample_heic_path, format="HEIF")

    def test_heic_detection(self):
        with open(self.sample_heic_path, "rb") as f:
            data = f.read()
        self.assertTrue(is_heic_or_heif(data))

    def test_maximum_quality_conversion(self):
        res = convert_heic_to_jpg(self.sample_heic_path, target_mb=None, quality=98)
        self.assertGreater(res.final_bytes, 1000)
        self.assertEqual(res.quality_used, 98)
        self.assertEqual(res.width, 600)
        self.assertEqual(res.height, 400)
        
        # Verify result is valid JPEG
        out_img = Image.open(io.BytesIO(res.data))
        self.assertEqual(out_img.format, "JPEG")
        self.assertEqual(out_img.size, (600, 400))

    def test_target_mb_optimization(self):
        # Target 0.15 MB = ~157,286 bytes
        target_mb = 0.15
        target_bytes = int(target_mb * 1024 * 1024)
        res = convert_heic_to_jpg(self.sample_heic_path, target_mb=target_mb, exact_bytes=False)
        self.assertLessEqual(res.final_bytes, target_bytes)
        self.assertGreater(res.quality_used, 10)

    def test_exact_bytes_padding(self):
        target_bytes = 250_000
        res = convert_heic_to_jpg(self.sample_heic_path, target_bytes=target_bytes, exact_bytes=True)
        self.assertEqual(res.final_bytes, target_bytes)
        self.assertTrue(res.is_exact_match)
        
        # Verify that decoders still open the padded JPEG cleanly
        out_img = Image.open(io.BytesIO(res.data))
        out_img.load()
        self.assertEqual(out_img.format, "JPEG")
        self.assertEqual(out_img.size, (600, 400))

    def test_rgba_handling(self):
        # Test converting an image with transparency
        rgba_img = Image.new("RGBA", (100, 100), color=(255, 0, 0, 128))
        buf = io.BytesIO()
        rgba_img.save(buf, format="PNG")
        
        # Should convert cleanly to RGB without error
        res = convert_heic_to_jpg(buf.getvalue(), target_mb=0.5)
        self.assertGreater(res.final_bytes, 100)
        out_img = Image.open(io.BytesIO(res.data))
        self.assertEqual(out_img.mode, "RGB")

if __name__ == "__main__":
    unittest.main()

