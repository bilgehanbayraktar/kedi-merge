import { registerSW } from 'virtual:pwa-register';

/** Offline support. Updates are downloaded quietly and apply on the next launch. */
export function registerServiceWorker(): void {
  registerSW();
}
