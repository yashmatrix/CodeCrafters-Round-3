/** Eased progress (0 to 1) through a tall section with a pinned child. Settles at both ends. */
export function smoothProgress(track: HTMLElement, onProgress: (progress: number) => void) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let current = -1;
  let frame = 0;
  const tick = () => {
    frame = 0;
    const distance = track.offsetHeight - window.innerHeight;
    const target = distance > 0 ? Math.min(1, Math.max(0, -track.getBoundingClientRect().top / distance)) : 0;
    current = current < 0 || still.matches || Math.abs(target - current) < 0.001 ? target : current + (target - current) * 0.09;
    onProgress(current);
    if (current !== target) frame = requestAnimationFrame(tick);
  };
  const refresh = () => { frame ||= requestAnimationFrame(tick); };
  window.addEventListener('scroll', refresh, { passive: true });
  window.addEventListener('resize', refresh);
  still.addEventListener('change', refresh);
  tick();
  return {
    reset: () => { current = -1; refresh(); },
    destroy: () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', refresh);
      window.removeEventListener('resize', refresh);
      still.removeEventListener('change', refresh);
    },
  };
}
