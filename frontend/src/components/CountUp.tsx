import { useEffect, useRef, useState } from 'react';

/** Counts to `value` once visible and always ends on the exact number. Later changes show at once. */
export default function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !value || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, Math.max(0, (now - start) / 800));
        setShown(t < 1 ? Math.round(value * (1 - (1 - t) ** 3)) : null);
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    });
    observer.observe(el);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); setShown(null); };
  }, [value]);
  return <span ref={ref} style={{ display: 'inline', margin: 0, font: 'inherit', color: 'inherit' }}>{shown ?? value}</span>;
}
