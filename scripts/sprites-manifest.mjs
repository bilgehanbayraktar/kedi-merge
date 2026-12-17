// Scans public/sprites/** and writes public/sprites/manifest.json (names without extension).
// themes/{id}/ holds seasonal replacements under the same sub folders.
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

const FOLDERS = ['items', 'generators', 'ui', 'characters', 'map', 'decor', 'backgrounds'];
const sprites = (prefix = '') =>
  Object.fromEntries(FOLDERS.map((folder) => [folder, scan(join(prefix, folder))]));

const themesRoot = join(root, 'themes');
const themes = existsSync(themesRoot)
  ? readdirSync(themesRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort()
  : [];
const manifest = {
  ...sprites(),
  themes: Object.fromEntries(themes.map((id) => [id, sprites(join('themes', id))])),
};
writeFileSync(join(root, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(
  `sprites manifest: ${Object.entries(manifest)
    .map(([k, v]) => `${k}=${Array.isArray(v) ? v.length : Object.keys(v).join(',')}`)
    .join(' ')}`,
);
