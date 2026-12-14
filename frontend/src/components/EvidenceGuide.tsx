import { useEffect, useRef, type CSSProperties } from 'react';
import SplitWords from './SplitWords';
import { scrollSpring, setSpringVars } from '../lib/spring';
import './evidence.css';

/** Adds data-in to [data-anim] nodes as they appear. Without JS or with reduced motion, nothing is hidden. */
function useEnter<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.setAttribute('data-in', '');
      observer.unobserve(entry.target);
    }), { threshold: 0.15 });
    setSpringVars(root);
    const gate = root.querySelector<HTMLElement>('.ev-gate');
    const stopScroll = gate ? scrollSpring(gate) : undefined;
    root.classList.add('armed');
    root.querySelectorAll('[data-anim]').forEach((node) => observer.observe(node));
    return () => { observer.disconnect(); stopScroll?.(); root.classList.remove('armed'); };
  }, []);
  return ref;
}

const delay = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;

const STATES = [
  { key: 'confirmed', name: 'Confirmed', lines: ['Stated clearly in the request.', 'Quote shown.', 'No review flag.'], tag: 'Verified', mark: 'M13 21l5 5 10-11' },
  { key: 'unclear', name: 'Unclear', lines: ['Stated, but vague, conditional, negated or in conflict.', 'Quote shown.', 'Review badge where interpretation is uncertain.'], tag: 'Uncertain', mark: 'M15.5 16a4.5 4.5 0 1 1 6.5 4c-1.500.8-2 1.600-2 3.200M20 28v.5' },
  { key: 'missing', name: 'Missing', lines: ['An important decision the request does not settle.', 'No quote.', 'Becomes a client question.'], tag: 'Unresolved', mark: 'M20 19v2' },
];
const CHECKS = ['Quote verified', 'No review flag', 'Clear polarity', 'Clear condition'];
const PRINCIPLES = [
  ['Responsible design', 'No accounts or database. Requests are processed by your backend and are not saved by this app. If an LLM key is configured, request text is also sent to that configured model provider.'],
  ['Human oversight', 'AI output may be wrong. The tool drafts; you decide. Suggested defaults are suggestions, never facts.'],
  ['Out of scope', 'Prices, contracts, project management, logins and payments. BriefReady solves the moment before work begins.'],
];

export default function EvidenceGuide() {
  const ref = useEnter<HTMLElement>();
  return (
    <section className="ev" ref={ref} aria-labelledby="ev-title">
      <header className="ev-head" data-anim>
        <div>
          <p className="ev-mono ev-accent">01 / Evidence classification</p>
          <h2 id="ev-title" className="ev-title"><SplitWords text="How every point is labelled." /></h2>
          <p className="ev-sub">Three states. One standard of evidence.</p>
        </div>
        <p className="ev-mono ev-note">System rules / 001</p>
      </header>

      <ol className="ev-states">
        {STATES.map((state, i) => (
          <li key={state.key} className={`ev-state is-${state.key}`} data-anim style={delay(i * 90)}>
            <span className="ev-index" aria-hidden="true">0{i + 1}</span>
            <svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" pathLength="1" /><path d={state.mark} pathLength="1" /></svg>
            <div className="ev-name"><h3>{state.name}</h3><span className="ev-mono">{state.tag}</span></div>
            <ul>{state.lines.map((line) => <li key={line}>{line}</li>)}</ul>
          </li>
        ))}
      </ol>

      <div className="ev-gate">
        <h3 className="ev-mono">The confirmation gate</h3>
        <ol className="ev-checks">
          {CHECKS.map((check, i) => (
            <li key={check} style={{ '--i': i } as CSSProperties}><i aria-hidden="true" /><span className="ev-mono">0{i + 1}</span><strong>{check}</strong></li>
          ))}
        </ol>
        <div className="ev-outcomes">
          <p className="ev-pass"><span>All conditions pass</span><strong>→ Auto-confirm</strong></p>
          <p className="ev-human"><span>Anything else</span><strong>→ Human review</strong></p>
        </div>
        <p className="ev-rule">An item can reach Confirmed automatically only if its quote is verified, it carries no review flag, and its polarity and condition are unambiguous. Anything else goes to a person, never to automatic confirmation.</p>
      </div>

      <aside className="ev-limits" data-anim>
        <h3 className="ev-mono">Known limitations</h3>
        <p>Cue-word rules cannot understand every sentence, so the tool errs towards flagging. A false flag costs one click; a false Confirmed can cost a client dispute.</p>
      </aside>
    </section>
  );
}

export function SiteFooter() {
  const ref = useEnter<HTMLElement>();
  return (
    <footer className="ev ev-footer" ref={ref}>
      <div className="ev-wrap" data-anim>
        <p className="ev-mono ev-accent">Operating principles / 03 pillars</p>
        <div className="ev-pillars">
          {PRINCIPLES.map(([title, text], i) => (
            <div key={title} style={delay(150 + i * 110)}>
              <span aria-hidden="true">0{i + 1}</span>
              <h2>{title}</h2>
              <p>{text}</p>
            </div>
          ))}
        </div>
        <div className="ev-sign" style={delay(550)}><strong>BriefReady</strong><span>Evidence before label. Never an assumption presented as fact.</span></div>
      </div>
    </footer>
  );
}
