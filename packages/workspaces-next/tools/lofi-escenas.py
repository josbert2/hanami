#!/usr/bin/env python3
"""Copia las imágenes de escenas de Lofito (~/dev/lofitoapp/src/assets/thumbnails) para el reproductor lofi:
public/lofi/<escena>.webp, su miniatura <escena>-mini.webp y la lista escenas.json."""
import json, re, sys
from pathlib import Path
from PIL import Image

SRC = Path.home() / "dev/lofitoapp/src/assets/thumbnails"
OUT = Path(sys.argv[1])

def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", re.sub(r"([a-z])([A-Z])", r"\1-\2", name).lower()).strip("-")

OUT.mkdir(parents=True, exist_ok=True)
names = []
for image in sorted(p for p in SRC.iterdir() if p.suffix.lower() in {".png", ".jpg", ".jpeg"}):
    name = slug(image.stem)
    img = Image.open(image).convert("RGB")
    img.save(OUT / f"{name}.webp", quality=88)
    img.resize((160, round(160 * img.height / img.width)), Image.LANCZOS).save(OUT / f"{name}-mini.webp", quality=80)
    names.append(name)
(OUT / "escenas.json").write_text(json.dumps(names))
print("escenas", len(names))
