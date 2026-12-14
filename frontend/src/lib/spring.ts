/** Spring presets from the d3motion-pro skill: [stiffness, damping], mass 1. */
export const SPRINGS = { soft: [260, 24], settle: [280, 22], pop: [520, 16] } as const;

/** Exposes each spring as a CSS `linear()` easing plus its settle time, so CSS transitions move like springs. */
export function setSpringVars(el: HTMLElement) {
  if (!CSS.supports('transition-timing-function', 'linear(0, 0.5, 1)')) return; // CSS falls back to a cubic-bezier
  Object.entries(SPRINGS).forEach(([name, [k, c]]) => {
    const decay = c / 2;
    const wd = Math.sqrt(k - decay * decay); // all presets are underdamped
    const seconds = Math.log(1000) / decay;
    const points = Array.from({ length: 41 }, (_, i) => {
      const t = (i / 40) * seconds;
      return i === 40 ? 1 : +(1 - Math.exp(-decay * t) * (Math.cos(wd * t) + (decay / wd) * Math.sin(wd * t))).toFixed(4);
    });
    el.style.setProperty(`--${name}`, `linear(${points.join(',')})`);
    el.style.setProperty(`--${name}-t`, `${Math.round(seconds * 1000)}ms`);
  });
}

/** Writes `--p` (0 to 1) on `el` as it scrolls up the viewport, smoothed by a spring. Never runs backwards. */
export function scrollSpring(el: HTMLElement) {
  const [k, c] = SPRINGS.soft;
  let target = 0, value = 0, speed = 0, frame = 0, last = 0;
  const tick = (now: number) => {
    const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
    last = now;
    speed += (k * (target - value) - c * speed) * dt;
    value += speed * dt;
    const done = Math.abs(target - value) < 0.001 && Math.abs(speed) < 0.01;
    el.style.setProperty('--p', String(done ? target : Math.min(1, value)));
    frame = done ? 0 : requestAnimationFrame(tick);
    if (done) last = 0;
  };
  const read = () => {
    const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    const raw = atEnd ? 1 : (window.innerHeight * 0.9 - el.getBoundingClientRect().top) / (window.innerHeight * 0.6);
    const next = Math.min(1, Math.max(target, raw));
    if (next === target) return;
    target = next;
    frame ||= requestAnimationFrame(tick);
  };
  el.style.setProperty('--p', '0');
  window.addEventListener('scroll', read, { passive: true });
  window.addEventListener('resize', read);
  read();
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('scroll', read);
    window.removeEventListener('resize', read);
    el.style.removeProperty('--p');
  };
}
