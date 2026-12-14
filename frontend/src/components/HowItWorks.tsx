import { useEffect, useRef } from 'react';
import { smoothProgress } from '../lib/scrollProgress';
import SplitWords from './SplitWords';
import ScrollCue from './ScrollCue';
import circuitTop from '../assets/how-circuit-top.png';
import circuitLeft from '../assets/how-circuit-left.png';
import circuitRight from '../assets/how-circuit-right.png';

const CARDS = [
  ['Evidence-gated', 'Every Confirmed or Unclear point quotes the request. The server checks that the quote exists.'],
  ['Interpretation-checked', 'Negation, conditions, contradictions and conflicting dates or numbers go to human review.'],
  ['Human in control', 'Every label is editable. Nothing becomes Confirmed without a verified quote or an explicit client-confirmation note.'],
];

export default function HowItWorks() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const track = ref.current;
    if (!track) return;
    const cards = Array.from(track.querySelectorAll<HTMLElement>('.how-card'));
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const backdrop = track.querySelector<HTMLElement>('.how-bg');
    const scroll = smoothProgress(track, (progress) => {
      if (backdrop) backdrop.style.translate = still.matches ? '0 0' : `0 ${(0.5 - progress) * 24}px`;
      cards.forEach((card, i) => {
        const shown = still.matches ? 1 : Math.min(1, Math.max(0, (progress - 0.08 - i * 0.26) / 0.18));
        card.style.opacity = String(shown);
        card.style.transform = `translateY(${(1 - shown) * 16}px)`;
      });
    });
    return scroll.destroy;
  }, []);

  return (
    <div className="how-track" ref={ref}>
      <div className="how-stage">
        <div className="how-bg" aria-hidden="true">
          <img className="how-bg-top" src={circuitTop} alt="" decoding="async" />
          <img className="how-bg-left" src={circuitLeft} alt="" decoding="async" />
          <img className="how-bg-right" src={circuitRight} alt="" decoding="async" />
        </div>
        <h2 className="split"><SplitWords text="Every point has to earn its label" /></h2>
        {CARDS.map(([title, text]) => (
          <article className="how-card" key={title}>
            <i aria-hidden="true" />
            <h3>{title}</h3>
            <p>{text}</p>
          </article>
        ))}
        <ScrollCue hideAt={0.82} to={() => ref.current?.nextElementSibling as HTMLElement | null} />
      </div>
    </div>
  );
}
