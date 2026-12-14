/** Carries the active colours to the page around the canvas and to the DOM dialogs. */
import { COLORS } from '../render/theme';

const css = (color: number) => `#${color.toString(16).padStart(6, '0')}`;

export function applyDocumentTheme(): void {
  const style = document.documentElement.style;
  style.setProperty('--bg', css(COLORS.bg));
  style.setProperty('--panel', css(COLORS.panel));
  style.setProperty('--text', COLORS.text);
  style.setProperty('--text-light', COLORS.textLight);
  style.setProperty('--accent', css(COLORS.accent));
  style.setProperty('--disabled', css(COLORS.disabled));
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', css(COLORS.bg));
}
