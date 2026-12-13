/** Sound layer. A real implementation (phase 4) subscribes to core events and honours these. */
export interface AudioService {
  setSound(on: boolean): void;
  setMusic(on: boolean): void;
}

/** MVP: does nothing. */
export class SilentAudio implements AudioService {
  setSound(_on: boolean): void {
    void _on;
  }
  setMusic(_on: boolean): void {
    void _on;
  }
}
