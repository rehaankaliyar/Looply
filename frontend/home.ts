// Keep this loader free of React/Three imports; the static hero paints first.
import { canEnhance, supportsWebGL } from './policy';

export function enhanceHome(host: HTMLElement) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let dispose: (() => void) | undefined;
  let generation = 0;
  let failed = false;
  let idle: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let trigger: HTMLButtonElement | undefined;
  let stopped = false;

  const load = async () => {
    const token = ++generation;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (stopped || failed || !canEnhance(motion.matches, connection?.saveData === true)) return;
    if (!supportsWebGL()) { failed = true; trigger?.remove(); return; }
    try {
      if (trigger) { trigger.disabled = true; trigger.textContent = 'Memuat visual…'; }
      const { mountScene } = await import('./scene');
      if (stopped || token !== generation || motion.matches) return;
      trigger?.remove();
      dispose = mountScene(host, () => {
        failed = true;
        host.parentElement?.removeAttribute('data-scene-ready');
        dispose?.();
        dispose = undefined;
      });
    } catch {
      // The static fashion illustration remains available even if a chunk fails.
      failed = true;
      trigger?.remove();
    }
  };
  const schedule = () => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (stopped || failed || !canEnhance(motion.matches, connection?.saveData === true)) return;
    // Mobile starts with the lightweight art. GPU work requires an intentional tap.
    if (matchMedia('(max-width: 767px)').matches) {
      trigger?.remove();
      trigger = document.createElement('button');
      trigger.type = 'button'; trigger.className = 'fashion-motion';
      trigger.textContent = 'Gerakkan visual';
      trigger.addEventListener('click', () => void load(), { once: true });
      host.appendChild(trigger);
      return;
    }
    timer = setTimeout(() => {
      if ('requestIdleCallback' in window) idle = window.requestIdleCallback(() => void load());
      else void load();
    }, 2000);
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
    if (idle !== undefined) window.cancelIdleCallback(idle);
    if (timer !== undefined) clearTimeout(timer);
    trigger?.remove();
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
    trigger?.remove();
    dispose?.(); host.parentElement?.removeAttribute('data-scene-ready');
  };
}
