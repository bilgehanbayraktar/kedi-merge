/** The loading screen written in index.html. */

/** Long enough to be seen: the files are usually cached and load almost at once. */
const MIN_VISIBLE_MS = 2200;
const FILL_MS = 300;
const FADE_MS = 350;

export function hideSplash(): void {
  const splash = document.getElementById('splash');
  if (!splash) return;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = still ? 0 : Math.max(0, MIN_VISIBLE_MS - performance.now());
  setTimeout(() => {
    splash.classList.add('ready');
    setTimeout(
      () => {
        splash.classList.add('done');
        setTimeout(() => splash.remove(), FADE_MS);
      },
      still ? 0 : FILL_MS,
    );
  }, wait);
}
