/** Shared flag so board input is ignored while a modal popup is open. */
export class UiState {
  private modals = 0;
  get blocked(): boolean {
    return this.modals > 0;
  }
  openModal(): void {
    this.modals++;
  }
  closeModal(): void {
    this.modals = Math.max(0, this.modals - 1);
  }
}
