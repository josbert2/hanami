#!/usr/bin/env python3
"""Convierte los videos de fondos/Minecraft en imágenes ASCII oscuras, al estilo de hero-ascii-dark.avif."""
import subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps

SRC = Path.home() / ".local/share/lens-workspaces/fondos/Minecraft"
OUT = Path(sys.argv[1])
W, H = 2400, 1350
CELL_W, CELL_H = 7, 11
RAMP = " .'`:-=+*ixzo#%@"
FONT = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf", 11)

def frame(video: Path) -> Image.Image:
    dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(video)]))
    png = Path("/tmp") / f"{video.stem}-frame.png"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(dur * 0.4), "-i", str(video), "-frames:v", "1",
                    "-vf", f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H}", str(png)], check=True)
    return Image.open(png).convert("RGB")

def ascii_image(img: Image.Image) -> Image.Image:
    cols, rows = W // CELL_W, H // CELL_H
    small = ImageOps.autocontrast(img.resize((cols, rows), Image.BILINEAR), cutoff=1)
    out = Image.new("RGB", (W, H), (13, 13, 13))
    draw = ImageDraw.Draw(out)
    px = small.load()
    for y in range(rows):
        for x in range(cols):
            r, g, b = px[x, y]
            lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
            idx = int(lum ** 0.6 * (len(RAMP) - 1) + 0.5)
            ch = RAMP[idx]
            if ch == " ":
                continue
            k = 1.45  # apagado, como la referencia
            color = (min(255, int(r * k)), min(255, int(g * k)), min(255, int(b * k)))
            draw.text((x * CELL_W, y * CELL_H), ch, font=FONT, fill=color)
    return out

OUT.mkdir(parents=True, exist_ok=True)
for video in sorted(SRC.glob("*.mp4")):
    png = OUT / f"{video.stem}.png"
    ascii_image(frame(video)).save(png)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(png), "-c:v", "libaom-av1", "-still-picture", "1", "-crf", "34",
                    str(OUT / f"minecraft-{video.stem}.avif")], check=True)
    png.unlink()
    print("ok", video.stem)
