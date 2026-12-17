#!/usr/bin/env python3
"""Magenta zeminli sprite sheet'ten, nesne tespitiyle sprite üretir.

Seviyeli (item zinciri, boyut seviyeyle büyür):
  python tools/slice_sheet.py tools/sheets/bira.jpeg --chain bira --count 7
Seviyesiz (üretici, ikon; hepsine aynı ölçek):
  python tools/slice_sheet.py tools/sheets/ikon.jpeg --names coin,energy,xp \\
      --out-dir public/sprites/ui --size 64
Kurulum:  python3 -m venv tools/.venv && tools/.venv/bin/pip install -r tools/requirements.txt
"""
import argparse
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
ITEMS_DIR = ROOT / "public" / "sprites" / "items"
OUT_DIR = ROOT / "tools" / "out"

MIN_SCALE, MAX_SCALE = 0.72, 1.00  # en uzun kenar / hücre (ilk ve son seviye)
EDGE_BAND = 4  # despill uygulanan kenar şeridi (kaynak pikseli)
UNIFORM_SCALE = 0.90  # seviyesiz modda en büyük nesne / hücre (--fill ile değişir)
ALPHA_CUTOFF = 0.45
WISP_MIN_DIST = 40  # zeminden en az bu kadar farklı pikseller buhar adayı
WISP_AREA = (100, 2000)  # daha küçüğü gürültü, daha büyüğü parıltı halesi
WISP_MAX_CONTACT = 0.08  # nesneye yapışık piksel oranı
WISP_COLOR = (212, 192, 200)
LEAF_MAX_WARMTH = 18  # R-B farkı bundan küçük pikseller yapraktır (dal ve kozalak kahverengidir)
LEAF_RGB = (0.86, 1.34, 0.94)  # parlaklık başına çam yeşili; sheet'teki geniş yapraklardan ölçüldü


def chroma_key(rgb, tolerance):
    """Ön plan maskesi. Zemin rengi görselin üst satırlarından ölçülür."""
    arr = rgb.astype(np.float32)
    bg = np.median(arr[:4].reshape(-1, 3), axis=0)
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    near_bg = np.sqrt(((arr - bg) ** 2).sum(axis=2)) < tolerance
    # Gölgeli/koyulaşmış magenta: R ve B yüksek ve birbirine yakın, G çok düşük.
    shaded = (np.minimum(r, b) - g > 150) & (np.abs(r - b) < 80)
    return ~(near_bg | shaded)


def find_wisps(rgb, mask):
    """Buhar gibi nesneden ayrık, zemine çok yakın yarı saydam parçalar.

    Kenar saçağı ve parıltı haleleri dahil edilmez.
    """
    arr = rgb.astype(np.float32)
    bg = np.median(arr[:4].reshape(-1, 3), axis=0)
    band = ndimage.binary_dilation(mask, iterations=EDGE_BAND)
    weak = ~band & (np.sqrt(((arr - bg) ** 2).sum(axis=2)) >= WISP_MIN_DIST)
    labels, n = ndimage.label(weak, structure=np.ones((3, 3)))
    area = np.bincount(labels.ravel(), minlength=n + 1)
    touching = labels[ndimage.binary_dilation(band)]
    contact = np.bincount(touching, minlength=n + 1) / np.maximum(area, 1)
    keep = (area >= WISP_AREA[0]) & (area <= WISP_AREA[1]) & (contact < WISP_MAX_CONTACT)
    keep[0] = False
    # İnce çizgiler küçültmede kaybolmasın diye biraz kalınlaştır.
    return ndimage.binary_dilation(keep[labels], iterations=2)


def despill(rgb, mask):
    """Yalnızca kenar şeridinde magenta taşmasını giderir (iç pembeler korunur)."""
    out = rgb.astype(np.int16)
    edge = mask & (ndimage.distance_transform_edt(mask) <= EDGE_BAND)
    spill = np.clip(np.minimum(out[..., 0], out[..., 2]) - out[..., 1], 0, None)
    spill[~edge] = 0
    out[..., 0] -= spill
    out[..., 2] -= spill
    return np.clip(out, 0, 255).astype(np.uint8)


def drop_specks(mask, min_area):
    labels, n = ndimage.label(mask, structure=np.ones((3, 3)))
    areas = np.bincount(labels.ravel(), minlength=n + 1)
    keep = areas >= min_area
    keep[0] = False
    return keep[labels]


def bbox(mask):
    ys, xs = np.nonzero(mask)
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def detect_objects(mask, dilate_ratio):
    """Genişletilmiş maskede bileşenleri bulur; orijinal maske parçalarını döndürür."""
    h = mask.shape[0]
    radius = h * dilate_ratio
    dilated = ndimage.distance_transform_edt(~mask) <= radius
    labels, n = ndimage.label(dilated, structure=np.ones((3, 3)))
    min_object_area = (h * 0.07) ** 2  # tek başına kalan gürültü
    objects = [mask & (labels == i) for i in range(1, n + 1)]
    objects = [o for o in objects if o.sum() >= min_object_area]
    return sorted(objects, key=lambda o: sum(bbox(o)[0::2]) / 2)


def cut_objects(mask, cuts):
    edges = [0] + cuts + [mask.shape[1]]
    objects = []
    for left, right in zip(edges, edges[1:]):
        part = np.zeros_like(mask)
        part[:, left:right] = mask[:, left:right]
        if part.any():
            objects.append(part)
    return objects


def write_debug(sheet, objects, path):
    img = sheet.copy()
    draw = ImageDraw.Draw(img)
    for i, obj in enumerate(objects, 1):
        x0, y0, x1, y1 = bbox(obj)
        draw.rectangle([x0, y0, x1 - 1, y1 - 1], outline=(0, 0, 0), width=4)
        draw.rectangle([x0, y0, x0 + 34, y0 + 18], fill=(0, 0, 0))
        draw.text((x0 + 5, y0 + 4), str(i), fill=(255, 255, 255))
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path)


def shrink(rgb, mask, target):
    """En uzun kenarı `target` olacak şekilde alan ortalamasıyla (alpha-premultiplied) küçültür."""
    x0, y0, x1, y1 = bbox(mask)
    alpha = mask[y0:y1, x0:x1].astype(np.float32)
    color = rgb[y0:y1, x0:x1].astype(np.float32) * alpha[..., None]
    scale = target / max(x1 - x0, y1 - y0)
    size = (max(1, round((x1 - x0) * scale)), max(1, round((y1 - y0) * scale)))

    def resize(channel):
        return np.asarray(Image.fromarray(channel).resize(size, Image.BOX))

    a = resize(alpha)
    c = np.stack([resize(color[..., i]) for i in range(3)], axis=2)
    c = np.clip(c / np.maximum(a, 1e-6)[..., None], 0, 255)
    solid = a >= ALPHA_CUTOFF
    out = np.zeros(a.shape + (4,), dtype=np.uint8)
    out[solid, :3] = np.round(c[solid]).astype(np.uint8)
    out[solid, 3] = 255
    return out


def keep_largest(obj):
    """Nesnenin en büyük parçası; çevresine serpilmiş kar taneleri gibi kopuk parçalar atılır."""
    labels, n = ndimage.label(obj, structure=np.ones((3, 3)))
    if n < 2:
        return obj
    area = np.bincount(labels.ravel())
    area[0] = 0
    return labels == area.argmax()


def regreen(sprite):
    """İnce iğne yaprakları yeşile döndürür.

    İğneler tümüyle kenar şeridinde kaldığı için despill onları griye çevirir; parlaklıkları
    doğrudur, yalnızca renkleri geri verilir.
    """
    color = sprite[..., :3].astype(np.float32)
    leaf = (sprite[..., 3] > 0) & (color[..., 0] - color[..., 2] < LEAF_MAX_WARMTH)
    luma = color[..., 0] * 0.299 + color[..., 1] * 0.587 + color[..., 2] * 0.114
    green = np.clip(luma[..., None] * np.array(LEAF_RGB, dtype=np.float32), 0, 255)
    sprite[leaf, :3] = np.round(green[leaf]).astype(np.uint8)


def apply_palette(sprites, colors):
    """Zincirin tüm opak piksellerinden ortak palet çıkarır ve uygular."""
    pixels = np.concatenate([s[s[..., 3] > 0, :3] for s in sprites])
    strip = Image.fromarray(pixels.reshape(1, -1, 3))
    quantized = strip.quantize(colors=colors, method=Image.MEDIANCUT, kmeans=8, dither=Image.NONE)
    mapped = np.asarray(quantized.convert("RGB")).reshape(-1, 3)
    offset = 0
    for s in sprites:
        solid = s[..., 3] > 0
        count = int(solid.sum())
        s[solid, :3] = mapped[offset : offset + count]
        offset += count


def place(sprite, size, fill):
    """Yatayda ortalar, alttan hizalar (tüm seviyelerde aynı taban çizgisi)."""
    cell = np.zeros((size, size, 4), dtype=np.uint8)
    h, w = sprite.shape[:2]
    margin = max(1, round(size * (1 - fill) / 2))
    x, y = (size - w) // 2, max(0, size - margin - h)
    cell[y : y + h, x : x + w] = sprite
    return Image.fromarray(cell)


def write_preview(cells, size, path):
    zoom = max(1, 192 // size)
    tile = size * zoom + 8
    panel = tile * len(cells)
    preview = Image.new("RGB", (panel * 2 + 16, tile), (255, 0, 255))
    for p, bg in enumerate([(38, 34, 44), (246, 240, 230)]):
        left = p * (panel + 16)
        preview.paste(bg, (left, 0, left + panel, tile))
        for i, cell in enumerate(cells):
            big = cell.resize((size * zoom, size * zoom), Image.NEAREST)
            preview.paste(big, (left + i * tile + 4, 4), big)
    path.parent.mkdir(parents=True, exist_ok=True)
    preview.save(path)


def parse_args():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("sheet", type=Path)
    mode = ap.add_mutually_exclusive_group(required=True)
    mode.add_argument("--chain", help="seviyeli mod: zincir id")
    mode.add_argument("--names", help="seviyesiz mod: soldan sağa dosya adları, virgüllü")
    ap.add_argument("--count", type=int, default=7, help="seviyeli modda nesne sayısı")
    ap.add_argument("--out-dir", type=Path, help="seviyesiz modda çıktı klasörü")
    ap.add_argument("--size", type=int, default=128, help="hücre boyutu (px)")
    ap.add_argument("--fill", type=float, default=UNIFORM_SCALE, help="seviyesiz modda doluluk")
    ap.add_argument("--colors", type=int, default=32)
    ap.add_argument("--tolerance", type=float, default=110, help="chroma key toleransı")
    ap.add_argument("--dilate", type=float, default=0.08, help="genişletme / görsel yüksekliği")
    ap.add_argument("--cuts", help="elle kesim x'leri (kaynak pikseli): x1,x2,...")
    ap.add_argument("--foliage", help="ince yeşil iğneli nesnelerin sıra numaraları: 1,3,...")
    ap.add_argument("--solo", action="store_true", help="kopuk küçük parçaları at (kar tanesi)")
    args = ap.parse_args()
    if bool(args.names) != bool(args.out_dir):
        ap.error("--names ve --out-dir birlikte verilmeli")
    return args


def main():
    args = parse_args()
    names = args.names.split(",") if args.names else None
    count = len(names) if names else args.count
    # Önizleme ve debug dosyalarının öneki.
    label = args.chain or args.sheet.stem
    sheet = Image.open(args.sheet).convert("RGB")
    rgb = np.asarray(sheet)
    mask = drop_specks(chroma_key(rgb, args.tolerance), min_area=20)
    wisps = find_wisps(rgb, mask)
    mask = mask | wisps

    if args.cuts:
        cuts = sorted(int(x) for x in args.cuts.split(","))
        objects = cut_objects(mask, cuts)
    else:
        objects = detect_objects(mask, args.dilate)

    debug_path = OUT_DIR / f"{label}_debug.png"
    if len(objects) != count:
        write_debug(sheet, objects, debug_path)
        sys.exit(
            f"HATA: {count} nesne bekleniyordu, {len(objects)} bulundu. "
            f"Kutular: {debug_path}\n--dilate değerini değiştirin ya da --cuts x1,x2,... verin."
        )
    debug_path.unlink(missing_ok=True)
    if args.solo:
        objects = [keep_largest(obj) for obj in objects]

    for i, obj in enumerate(objects, 1):
        x0, y0, x1, y1 = bbox(obj)
        if x0 == 0 or y0 == 0 or x1 == sheet.width or y1 == sheet.height:
            print(f"uyarı: {label} {i}. nesne sheet kenarına değiyor, kırpık olabilir")

    if names:
        longest = []
        for obj in objects:
            x0, y0, x1, y1 = bbox(obj)
            longest.append(max(x1 - x0, y1 - y0))
        factor = args.size * args.fill / max(longest)
        targets = [round(side * factor) for side in longest]
        fill, out_dir, stems = args.fill, args.out_dir.resolve(), names
    else:
        step = (MAX_SCALE - MIN_SCALE) / max(1, count - 1)
        targets = [round(args.size * (MIN_SCALE + step * i)) for i in range(count)]
        fill, out_dir = MAX_SCALE, ITEMS_DIR
        stems = [f"{args.chain}_{level}" for level in range(1, count + 1)]

    rgb = despill(rgb, mask)
    rgb[wisps] = WISP_COLOR
    sprites = [shrink(rgb, obj, target) for obj, target in zip(objects, targets)]
    for number in (args.foliage or "").split(","):
        if number:
            regreen(sprites[int(number) - 1])
    apply_palette(sprites, args.colors)

    out_dir.mkdir(parents=True, exist_ok=True)
    cells = [place(sprite, args.size, fill) for sprite in sprites]
    for stem, cell in zip(stems, cells):
        cell.save(out_dir / f"{stem}.png")
    preview_path = OUT_DIR / f"{label}_preview.png"
    write_preview(cells, args.size, preview_path)
    print(f"{label}: {len(cells)} sprite, önizleme {preview_path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
