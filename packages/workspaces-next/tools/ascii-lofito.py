#!/usr/bin/env python3
"""Pasa las imágenes de escenas de Lofito (~/dev/lofitoapp/src/assets/thumbnails) a ASCII oscuro, con el mismo
dibujo que ascii-fondos.py, para el reproductor lofi: public/lofi/<escena>.avif y una miniatura <escena>-mini.webp."""
import importlib.util, re, subprocess, sys
from pathlib import Path
from PIL import Image

spec = importlib.util.spec_from_file_location("fondos", Path(__file__).with_name("ascii-fondos.py"))
SRC = Path.home() / "dev/lofitoapp/src/assets/thumbnails"
OUT = Path(sys.argv[1])
W, H = 1600, 900

# ascii-fondos.py convierte al importarlo; aquí solo se toma su ascii_image con otro tamaño.
source = Path(spec.origin).read_text().split("OUT.mkdir")[0].replace("OUT = Path(sys.argv[1])", "").replace("W, H = 2400, 1350", f"W, H = {W}, {H}")
fondos = {}
exec(source, fondos)

def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", re.sub(r"([a-z])([A-Z])", r"\1-\2", name).lower()).strip("-")

OUT.mkdir(parents=True, exist_ok=True)
for image in sorted(p for p in SRC.iterdir() if p.suffix.lower() in {".png", ".jpg", ".jpeg"}):
    name = slug(image.stem)
    if (OUT / f"{name}.avif").exists() and (OUT / f"{name}-mini.webp").exists():
        continue
    img = Image.open(image).convert("RGB")
    ratio = max(W / img.width, H / img.height)
    img = img.resize((round(img.width * ratio), round(img.height * ratio)), Image.LANCZOS)
    left, top = (img.width - W) // 2, (img.height - H) // 2
    art = fondos["ascii_image"](img.crop((left, top, left + W, top + H)))
    png = OUT / f"{name}.png"
    art.save(png)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(png), "-c:v", "libaom-av1", "-still-picture", "1", "-cpu-used", "8", "-row-mt", "1", "-crf", "36", str(OUT / f"{name}.avif")], check=True)
    art.resize((160, 90), Image.LANCZOS).save(OUT / f"{name}-mini.webp", quality=80)
    png.unlink()
    print("ok", name)

# La lista que lee el reproductor: las escenas con su imagen y su miniatura.
done = sorted(p.stem for p in OUT.glob("*.avif") if (OUT / f"{p.stem}-mini.webp").exists())
(OUT / "escenas.json").write_text(__import__("json").dumps(done))
print("escenas.json", len(done))
