// Scans public/sprites/** and writes public/sprites/manifest.json (names without extension).
import { readdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'sprites');
const scan = (dir) =>
  existsSync(join(root, dir))
    ? readdirSync(join(root, dir))
        .filter((f) => f.toLowerCase().endsWith('.png'))
        .map((f) => f.slice(0, -4))
        .sort()
    : [];

const manifest = {
  items: scan('items'),
  generators: scan('generators'),
  ui: scan('ui'),
  characters: scan('characters'),
  map: scan('map'),
  decor: scan('decor'),
  backgrounds: scan('backgrounds'),
};
writeFileSync(join(root, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(
  `sprites manifest: ${Object.entries(manifest)
    .map(([k, v]) => `${k}=${v.length}`)
    .join(' ')}`,
);
