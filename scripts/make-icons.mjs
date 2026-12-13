// PWA icons: the crowned cat sprite on a pastel background -> public/icons/.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = PNG.sync.read(readFileSync(join(root, 'public/sprites/items/kedi_7.png')));

const BACKGROUND = [253, 231, 239]; // theme colour #fde7ef
const DISC = [246, 207, 220];
const CAT_SHARE = 0.8; // of the icon side; stays inside the maskable safe zone
const DISC_SHARE = 0.46; // radius
const SAMPLES = 4; // per axis and pixel: crisp pixel art at non-integer scales

function bounds(png) {
  let [x0, y0, x1, y1] = [png.width, png.height, 0, 0];
  for (let y = 0; y < png.height; y++) {
    for (let x = 0; x < png.width; x++) {
      if (png.data[(y * png.width + x) * 4 + 3] === 0) continue;
      [x0, y0] = [Math.min(x0, x), Math.min(y0, y)];
      [x1, y1] = [Math.max(x1, x + 1), Math.max(y1, y + 1)];
    }
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

function icon(size) {
  const cat = bounds(source);
  const scale = (size * CAT_SHARE) / Math.max(cat.w, cat.h);
  const left = (size - cat.w * scale) / 2;
  const top = (size - cat.h * scale) / 2;
  const out = new PNG({ width: size, height: size });

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0];
      for (let sy = 0; sy < SAMPLES; sy++) {
        for (let sx = 0; sx < SAMPLES; sx++) {
          const px = x + (sx + 0.5) / SAMPLES;
          const py = y + (sy + 0.5) / SAMPLES;
          const inDisc = Math.hypot(px - size / 2, py - size / 2) <= size * DISC_SHARE;
          let colour = inDisc ? DISC : BACKGROUND;
          const u = Math.floor((px - left) / scale);
          const v = Math.floor((py - top) / scale);
          if (u >= 0 && u < cat.w && v >= 0 && v < cat.h) {
            const i = ((cat.y + v) * source.width + cat.x + u) * 4;
            if (source.data[i + 3] > 127) colour = source.data.subarray(i, i + 3);
          }
          for (let c = 0; c < 3; c++) sum[c] += colour[c];
        }
      }
      const i = (y * size + x) * 4;
      for (let c = 0; c < 3; c++) out.data[i + c] = Math.round(sum[c] / SAMPLES ** 2);
      out.data[i + 3] = 255; // iOS paints transparency black
    }
  }
  return PNG.sync.write(out);
}

const dir = join(root, 'public/icons');
mkdirSync(dir, { recursive: true });
for (const [name, size] of [
  ['icon-192', 192],
  ['icon-512', 512],
  ['apple-touch-icon', 180],
]) {
  writeFileSync(join(dir, `${name}.png`), icon(size));
}
console.log('icons written to public/icons');
