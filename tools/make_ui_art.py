#!/usr/bin/env python3
"""Harita sheet'inden 720x1280 arka plan üretir.

tools/.venv/bin/python tools/make_ui_art.py
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SPRITES = ROOT / "public" / "sprites"

def map_background():
    src = Image.open(ROOT / "tools" / "sheets" / "harita.jpeg").convert("RGB")
    out = src.resize((720, 1280), Image.LANCZOS)
    # 256 renk dosyayı küçültür; çizim zaten az renkli.
    return out.quantize(colors=256, method=Image.MEDIANCUT, dither=Image.NONE)


def main():
    (SPRITES / "backgrounds").mkdir(parents=True, exist_ok=True)
    map_background().save(SPRITES / "backgrounds" / "harita.png", optimize=True)


if __name__ == "__main__":
    main()
