#!/usr/bin/env python3
"""Draws every room with all its decor at the slots of src/data/map.json, to line them up.

Mirrors src/render/map/locationView.ts. Output: tools/out/{location}_room.png and rooms.png.
  tools/.venv/bin/python tools/room_overlay.py
"""
import json
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SPRITES = ROOT / "public" / "sprites"
CELL, BASE_ORIGIN, SHADOW_ALPHA = 160, 0.95, 0.18
ORDER = {"ground": 0, "wall": 1, "floor": 2}


def draw(location, tasks):
    room = Image.open(SPRITES / "backgrounds" / f"{location}.png").convert("RGBA")
    for task in sorted(tasks, key=lambda t: (ORDER[t["slot"]["layer"]], t["slot"]["y"])):
        slot = task["slot"]
        size = round(CELL * slot["scale"])
        sprite = Image.open(SPRITES / "decor" / f"{task['decorId']}.png").convert("RGBA")
        sprite = sprite.resize((size, size), Image.NEAREST)
        if slot["flipX"]:
            sprite = sprite.transpose(Image.FLIP_LEFT_RIGHT)
        x, y = slot["x"] - size // 2, slot["y"] - round(size * BASE_ORIGIN)
        if slot["layer"] == "floor":
            left, _, right, _ = sprite.getbbox()
            width = (right - left) * 0.9
            height = width * 0.34
            cx, cy = x + (left + right) / 2, slot["y"] - height * 0.4
            shade = Image.new("RGBA", room.size)
            ImageDraw.Draw(shade).ellipse(
                [cx - width / 2, cy - height / 2, cx + width / 2, cy + height / 2],
                fill=(138, 74, 98, round(255 * SHADOW_ALPHA)),
            )
            room.alpha_composite(shade)
        room.alpha_composite(sprite, (x, y))
    return room.convert("RGB")


def main():
    data = json.loads((ROOT / "src" / "data" / "map.json").read_text())
    out = ROOT / "tools" / "out"
    out.mkdir(exist_ok=True)
    rooms = []
    for location in data["locations"]:
        tasks = [t for t in data["tasks"] if t["locationId"] == location["id"]]
        room = draw(location["id"], tasks)
        room.save(out / f"{location['id']}_room.png")
        rooms.append(room)
    sheet = Image.new("RGB", (len(rooms) * 728, 960), "white")
    for i, room in enumerate(rooms):
        sheet.paste(room, (i * 728, 0))
    sheet.save(out / "rooms.png")


if __name__ == "__main__":
    main()
