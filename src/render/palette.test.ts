/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DARK, LIGHT, type Palette } from './palette';

const toInt = (c: number | string) => (typeof c === 'number' ? c : parseInt(c.slice(1), 16));

/** WCAG relative luminance contrast. */
function contrast(a: number | string, b: number | string): number {
  const luminance = (color: number) => {
    const channel = (v: number) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return (
      0.2126 * channel((color >> 16) & 255) +
      0.7152 * channel((color >> 8) & 255) +
      0.0722 * channel(color & 255)
    );
  };
  const [hi, lo] = [luminance(toInt(a)), luminance(toInt(b))].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

const hex = (color: number) => `#${color.toString(16).padStart(6, '0')}`;

describe('palettes', () => {
  const surfaces = (p: Palette) => [p.bg, p.panel, p.tileA, p.tileB, p.tabActive, p.boardBg];

  it.each([
    ['light', LIGHT],
    ['dark', DARK],
  ])('%s: body text reads on every surface (4.5:1)', (_, p) => {
    for (const s of surfaces(p)) expect(contrast(p.text, s), hex(s)).toBeGreaterThanOrEqual(4.5);
  });

  it('dark: button and toast labels read too', () => {
    for (const fill of [DARK.accent, DARK.accentDark, DARK.ready, DARK.disabled, DARK.toastBg])
      expect(contrast(DARK.textLight, fill), hex(fill)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(DARK.text, DARK.disabled)).toBeGreaterThanOrEqual(4.5);
  });

  it('dark avoids pure black and white', () => {
    for (const value of Object.values(DARK)) {
      expect(toInt(value)).not.toBe(0x000000);
      expect(toInt(value)).not.toBe(0xffffff);
    }
  });

  it('index.html paints the same backgrounds before the game loads', () => {
    const html = readFileSync('index.html', 'utf8');
    expect(html).toContain(hex(LIGHT.bg));
    expect(html).toContain(hex(DARK.bg));
  });
});
