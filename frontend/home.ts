// This entry intentionally has no React/Three imports. PHP paints the hero first.
import { canEnhance, supportsWebGL } from './policy';

const host = document.querySelector<HTMLElement>('[data-fashion-scene]');
if (host) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let dispose: (() => void) | undefined;
  let generation = 0;
  let failed = false;

  const load = async () => {
    const token = ++generation;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (failed || !canEnhance(motion.matches, connection?.saveData === true) || !supportsWebGL()) return;
    try {
      const { mountScene } = await import('./scene');
      if (token !== generation || motion.matches) return;
      dispose = mountScene(host, () => {
        failed = true;
        host.parentElement?.removeAttribute('data-scene-ready');
        dispose?.();
        dispose = undefined;
      });
    } catch {
      // The static fashion illustration remains available even if a chunk fails.
      failed = true;
    }
  };
  const schedule = () => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(() => void load(), { timeout: 1800 });
    else setTimeout(() => void load(), 200);
  };
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      observer.disconnect();
      schedule();
    }
  }, { rootMargin: '100px' });
  observer.observe(host);
  motion.addEventListener('change', () => {
    generation++;
    dispose?.();
    dispose = undefined;
    host.parentElement?.removeAttribute('data-scene-ready');
    if (!motion.matches) schedule();
  });
}
