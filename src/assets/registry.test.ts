import { describe, expect, it } from 'vitest';
import { AssetRegistry, assetKeys, filesFromManifest, textureKey } from './registry';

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

  it('finds the same folders again under each theme', () => {
    const files = filesFromManifest({
      characters: ['ipek'],
      themes: { yilbasi: { characters: ['ipek'], items: ['kedi_3'] } },
    });
    expect(files.map((f) => [f.theme, f.key, f.path])).toEqual([
      [undefined, 'char:ipek', 'characters/ipek.png'],
      ['yilbasi', 'item:kedi:3', 'themes/yilbasi/items/kedi_3.png'],
      ['yilbasi', 'char:ipek', 'themes/yilbasi/characters/ipek.png'],
    ]);
    expect(new Set(files.map(textureKey)).size).toBe(3);
  });
});

describe('sprite resolution', () => {
  const both = assetKeys.char('ipek');
  const plain = assetKeys.char('domino');
  const themedOnly = assetKeys.item('kedi', 3);
  function registry() {
    const r = new AssetRegistry();
    r.add(both);
    r.add(plain);
    r.add(both, 'yilbasi');
    r.add(themedOnly, 'yilbasi');
    return r;
  }

  it('goes theme, then default, then placeholder', () => {
    const r = registry();
    r.setTheme('yilbasi');
    expect(r.texture(both)).toBe(textureKey({ key: both, theme: 'yilbasi' }));
    expect(r.texture(themedOnly)).toBe(textureKey({ key: themedOnly, theme: 'yilbasi' }));
    expect(r.texture(plain)).toBe(plain);
    expect(r.texture('item:kedi:4')).toBeNull();
  });

  it('never shows theme sprites without that theme', () => {
    const r = registry();
    expect(r.texture(both)).toBe(both);
    expect(r.texture(themedOnly)).toBeNull();
    r.setTheme('baska');
    expect(r.texture(both)).toBe(both);
  });
});
