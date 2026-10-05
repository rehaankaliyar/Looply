// Keep this loader free of React/Three imports; the static hero paints first.
import { canEnhance, supportsWebGL } from './policy';

export function enhanceHome(host: HTMLElement) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let dispose: (() => void) | undefined;
  let generation = 0;
  let failed = false;
  let idle: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  const load = async () => {
    const token = ++generation;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (stopped || failed || !canEnhance(motion.matches, connection?.saveData === true) || !supportsWebGL()) return;
    try {
      const { mountScene } = await import('./scene');
      if (stopped || token !== generation || motion.matches) return;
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
    if ('requestIdleCallback' in window) idle = window.requestIdleCallback(() => void load(), { timeout: 1800 });
    else timer = setTimeout(() => void load(), 200);
  };
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      observer.disconnect();
      schedule();
    }
  }, { rootMargin: '100px' });
  observer.observe(host);
  const changed = () => {
    generation++;
    dispose?.();
    dispose = undefined;
    host.parentElement?.removeAttribute('data-scene-ready');
    if (!motion.matches) schedule();
  };
  motion.addEventListener('change', changed);
  return () => {
    stopped = true; generation++;
    observer.disconnect(); motion.removeEventListener('change', changed);
    if (idle !== undefined) window.cancelIdleCallback(idle);
    if (timer !== undefined) clearTimeout(timer);
    dispose?.(); host.parentElement?.removeAttribute('data-scene-ready');
  };
}
