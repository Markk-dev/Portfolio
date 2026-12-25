let hurry = false;
/** Somebody is waiting for the result: take bigger bites from now on. */
export const hurryUp = () => { hurry = true; };

/** Does long work in small bites between frames, so scrolling and animations stay smooth meanwhile. */
export async function calmly<T>(work: Generator<void, T>): Promise<T> {
  for (;;) {
    const end = performance.now() + (hurry || document.hidden ? 40 : 6);
    do { const r = work.next(); if (r.done) return r.value; } while (performance.now() < end);
    await new Promise<void>((ok) => { if (document.hidden) setTimeout(ok); else requestAnimationFrame(() => setTimeout(ok)); });
  }
}
