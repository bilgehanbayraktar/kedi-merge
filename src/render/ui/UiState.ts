/** Shared flag so input below is ignored while a modal popup is open. */
export class UiState {
  private modals = 0;
  private listeners: (() => void)[] = [];

  /** `popupMs` is how long a popup takes to appear. */
  constructor(readonly popupMs = 0) {}

  get blocked(): boolean {
    return this.modals > 0;
  }
  openModal(): void {
    this.modals++;
    this.changed();
  }
  closeModal(): void {
    this.modals = Math.max(0, this.modals - 1);
    this.changed();
  }
  onChange(listener: () => void): void {
    this.listeners.push(listener);
  }
  private changed(): void {
    for (const l of this.listeners) l();
  }
}
