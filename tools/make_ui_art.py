#!/usr/bin/env python3
"""Sheet'ten gelmeyen görseller: XP rozeti ve 720x1280'e indirilmiş harita arka planı.

tools/.venv/bin/python tools/make_ui_art.py
"""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SPRITES = ROOT / "public" / "sprites"

OUTLINE = (74, 40, 110, 255)
BODY = (146, 104, 214, 255)
SHINE = (188, 156, 240, 255)
SHADE = (112, 76, 176, 255)
WHITE = (255, 255, 255, 255)

LETTERS = {
    "X": ["##..##", "##..##", ".####.", "..##..", ".####.", "##..##", "##..##"],
    "P": ["#####.", "##..##", "##..##", "#####.", "##....", "##....", "##...."],
}


def xp_badge():
    """32x32 piksel sanatı, 3 kat büyütülür (96 px)."""
    im = Image.new("RGBA", (32, 32))
    d = ImageDraw.Draw(im)
    d.ellipse([1, 2, 30, 31], fill=OUTLINE)
    d.ellipse([3, 4, 28, 29], fill=SHADE)
    d.ellipse([3, 3, 28, 27], fill=BODY)
    d.arc([5, 5, 26, 25], 190, 300, fill=SHINE, width=2)
    x = 9
    for letter in "XP":
        for row, line in enumerate(LETTERS[letter]):
            for col, mark in enumerate(line):
                if mark == "#":
                    im.putpixel((x + col, 13 + row), OUTLINE)
                    im.putpixel((x + col, 12 + row), WHITE)
        x += 8
    return im.resize((96, 96), Image.NEAREST)


def map_background():
    src = Image.open(ROOT / "tools" / "sheets" / "harita.jpeg").convert("RGB")
    out = src.resize((720, 1280), Image.LANCZOS)
    # 256 renk dosyayı küçültür; çizim zaten az renkli.
    return out.quantize(colors=256, method=Image.MEDIANCUT, dither=Image.NONE)


def main():
    xp_badge().save(SPRITES / "ui" / "xp.png")
    (SPRITES / "backgrounds").mkdir(parents=True, exist_ok=True)
    map_background().save(SPRITES / "backgrounds" / "harita.png", optimize=True)


if __name__ == "__main__":
    main()
