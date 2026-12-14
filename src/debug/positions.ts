/**
 * Dev-only helper for lining up map nodes and decor slots with the paintings: switch it on, drag
 * things around, then copy the coordinates as JSON into src/data/map.json.
 */
import type { MapDef, Point } from '../core/types';

export function positionsJson(map: MapDef): string {
  const round = ({ x, y }: Point) => ({ x: Math.round(x), y: Math.round(y) });
  return JSON.stringify(
    {
      nodes: Object.fromEntries(map.locations.map((l) => [l.id, round(l.node)])),
      slots: Object.fromEntries(map.tasks.map((t) => [t.id, { ...t.slot, ...round(t.slot) }])),
    },
    null,
    1,
  );
}

export interface PositionEditor {
  readonly active: boolean;
  setVisible: (visible: boolean) => void;
  remove: () => void;
}

/** A small DOM toolbar above the tab bar. */
export function createPositionEditor(onToggle: () => void, onCopy: () => void): PositionEditor {
  let active = false;
  const bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;right:4px;bottom:90px;z-index:5;display:flex;gap:4px;';
  const button = (label: string, run: () => void) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = 'border:0;border-radius:8px;padding:6px 8px;font:12px system-ui;opacity:.8;';
    b.addEventListener('click', run);
    bar.append(b);
    return b;
  };
  const toggle = button('📍 Konum ayarı', () => {
    active = !active;
    toggle.textContent = active ? '📍 Ayar açık' : '📍 Konum ayarı';
    copy.hidden = !active;
    onToggle();
  });
  const copy = button('JSON kopyala', onCopy);
  copy.hidden = true;
  document.body.append(bar);
  return {
    get active() {
      return active;
    },
    setVisible: (visible) => {
      bar.style.display = visible ? 'flex' : 'none';
    },
    remove: () => bar.remove(),
  };
}
