import { describe, expect, it } from 'vitest';
import { AssetRegistry, assetKeys, filesFromManifest } from './registry';

describe('sprite manifest convention', () => {
  it('maps file names to registry keys', () => {
    const files = filesFromManifest({
      items: ['kedi_3', 'kahve_zinciri_12'],
      generators: ['kahve_makinesi'],
      ui: ['coin'],
      characters: ['sevgilim'],
    });
    expect(files.map((f) => f.key)).toEqual([
      'item:kedi:3',
      'item:kahve_zinciri:12',
      'generator:kahve_makinesi',
      'ui:coin',
      'char:sevgilim',
    ]);
    expect(files[0]?.path).toBe('items/kedi_3.png');
  });

  it('ignores badly named item files and tolerates an empty manifest', () => {
    expect(filesFromManifest({ items: ['kedi'] })).toEqual([]);
    expect(filesFromManifest({})).toEqual([]);
  });

  it('registry only knows added keys', () => {
    const r = new AssetRegistry();
    r.add(assetKeys.item('kedi', 1));
    expect(r.has('item:kedi:1')).toBe(true);
    expect(r.has('item:kedi:2')).toBe(false);
  });
});
