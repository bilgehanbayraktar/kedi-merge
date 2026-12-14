/** Which tab is on screen. Phaser-free so it can be unit tested. */
export type Tab = 'play' | 'map' | 'shop';

/** Tabs in bar order. Unfinished or disabled features have no tab. */
export function availableTabs(features: Record<string, boolean>): Tab[] {
  const tabs: Tab[] = ['play'];
  if (features.map) tabs.push('map');
  if (features.shop) tabs.push('shop');
  return tabs;
}

export class Nav {
  private current: Tab = 'play';
  private listeners: ((tab: Tab) => void)[] = [];

  constructor(readonly tabs: readonly Tab[]) {}

  get tab(): Tab {
    return this.current;
  }
  go(tab: Tab): void {
    if (tab === this.current || !this.tabs.includes(tab)) return;
    this.current = tab;
    for (const l of this.listeners) l(tab);
  }
  onChange(listener: (tab: Tab) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }
}
