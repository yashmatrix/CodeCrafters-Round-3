import { useEffect, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import { scrollToStop } from '../lib/scrollStop';

/** Bracketed section cue positioned inside its sticky section. */
export default function ScrollCue({
  to,
  hideAt = 0.95,
}: {
  to: () => HTMLElement | null;
  hideAt?: number;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    // Both call sites place the cue inside the intended tracking ancestor.
    const track = ref.current?.closest<HTMLElement>('.hero-track, .how-track');
    if (!track) return;

    let frame = 0;

    const update = () => {
      frame = 0;
      const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
      const distance = track.offsetHeight - viewportHeight;
      const progress = distance > 0
        ? Math.min(1, Math.max(0, -track.getBoundingClientRect().top / distance))
        : 0;
      const nextHidden = progress > hideAt;
      setHidden((current) => current === nextHidden ? current : nextHidden);
    };

    const scheduleUpdate = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };

    const resizeObserver = typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver(scheduleUpdate);

    resizeObserver?.observe(track);
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);
    window.visualViewport?.addEventListener('resize', scheduleUpdate);
    update();

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      window.visualViewport?.removeEventListener('resize', scheduleUpdate);
    };
  }, [hideAt]);

  return (
    <button
      ref={ref}
      type="button"
      className="scroll-cue"
      data-scroll-jump
      data-hidden={hidden}
      onClick={() => {
        const target = to();
        if (target) scrollToStop(target);
      }}
    >
      <i aria-hidden="true" />
      Scroll down
      <ArrowDown size={14} strokeWidth={1.5} aria-hidden="true" />
    </button>
  );
}
