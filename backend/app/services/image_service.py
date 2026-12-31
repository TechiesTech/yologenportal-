import colorsys
import warnings
from io import BytesIO

from fastapi import HTTPException
from fastapi.concurrency import run_in_threadpool
from PIL import Image, ImageOps

MAX_BYTES = 5 * 1024 * 1024
MAX_PIXELS = 25_000_000
FORMATS = ("JPEG", "PNG", "WEBP")
DEFAULT_THEME = {
    "primary": "#1F4E99", "background": "#F2F5FB", "text": "#0B1B36"}


class ImageService:
    async def prepare(self, content: bytes) -> tuple[bytes, dict]:
        """Validate the upload, rebuild it and pick its theme."""
        return await run_in_threadpool(self._prepare, content)

    def _prepare(self, content: bytes) -> tuple[bytes, dict]:
        if len(content) > MAX_BYTES:
            raise HTTPException(400, "Image must be 5 MB or less")
        try:
            with warnings.catch_warnings():
                warnings.simplefilter("error", Image.DecompressionBombWarning)
                image = Image.open(BytesIO(content), formats=FORMATS)
                if image.width * image.height > MAX_PIXELS:
                    raise HTTPException(400, "Image dimensions are too large")
                image = ImageOps.exif_transpose(image).convert("RGBA")
        except HTTPException:
            raise
        except Exception:
            raise HTTPException(400, "Upload a valid JPG, PNG or WEBP image")

        flat = Image.new("RGB", image.size, "white")
        flat.paste(image, mask=image.getchannel("A"))
        output = BytesIO()
        flat.save(output, "JPEG", quality=90)  # drops metadata and extras
        return output.getvalue(), self._theme(flat)

    def _theme(self, image: Image.Image) -> dict:
        small = image.copy()
        small.thumbnail((150, 150))
        reduced = small.quantize(colors=8).convert("RGB")
        best, best_score = None, 0
        for count, rgb in reduced.getcolors(maxcolors=22500):
            hue, light, sat = colorsys.rgb_to_hls(*(v / 255 for v in rgb))
            if 0.12 < light < 0.85 and sat > 0.25 and count * sat > best_score:
                best, best_score = (hue, light, sat), count * sat
        if not best:
            return dict(DEFAULT_THEME)

        hue, light, sat = best
        light = min(light, 0.38)
        # darken until white text is readable on it (contrast 4.5 or more)
        while 1.05 / (self._luminance(hue, light, sat) + 0.05) < 4.5:
            light -= 0.02
        soft = min(sat, 0.6)
        colours = {"primary": (light, sat), "background": (0.97, soft),
                   "text": (0.09, soft)}
        return {
            name: "#" + "".join(
                f"{round(v * 255):02X}"
                for v in colorsys.hls_to_rgb(hue, level, strength))
            for name, (level, strength) in colours.items()}

    def _luminance(self, hue: float, light: float, sat: float) -> float:
        red, green, blue = (
            v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
            for v in colorsys.hls_to_rgb(hue, light, sat))
        return 0.2126 * red + 0.7152 * green + 0.0722 * blue