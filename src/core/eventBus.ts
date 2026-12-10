import type { GameEventName, GameEvents } from './events';

type Handler<K extends GameEventName> = (payload: GameEvents[K]) => void;

export class EventBus {
  private handlers = new Map<GameEventName, Set<Handler<GameEventName>>>();

  /** @param onError called when a subscriber throws; a bad subscriber must not corrupt core state. */
  constructor(private onError: (e: unknown) => void = () => {}) {}

  on<K extends GameEventName>(name: K, handler: Handler<K>): () => void {
    let set = this.handlers.get(name);
    if (!set) this.handlers.set(name, (set = new Set()));
    set.add(handler as Handler<GameEventName>);
    return () => set.delete(handler as Handler<GameEventName>);
  }

  emit<K extends GameEventName>(name: K, payload: GameEvents[K]): void {
    const set = this.handlers.get(name);
    if (!set) return;
    for (const h of [...set]) {
      try {
        h(payload);
      } catch (e) {
        this.onError(e);
      }
    }
  }
}
