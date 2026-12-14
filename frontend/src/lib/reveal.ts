/** Site-wide reveal motion. Nothing is hidden unless this runs, so content stays visible if it fails.
 *  Uses `translate`/`scale` (not `transform`) so existing transforms are left alone. */
const EASE = 'cubic-bezier(.16,1,.3,1)';
const rise: Keyframe = { opacity: 0, translate: '0 24px' };
const rest: Keyframe = { opacity: 1, translate: '0 0', scale: '1', clipPath: 'inset(-12% -12% -12% -12%)' };

// Edit this table to tune the motion. First match wins.
const RULES: { match: string; from: Keyframe; ms: number; delay?: number }[] = [
  { match: '.split', from: {}, ms: 750 },
  { match: '.wordmark', from: { opacity: 0, clipPath: 'inset(0 100% 0 0)' }, ms: 800 },
  { match: '.nav-right > *', from: { opacity: 0, translate: '0 -8px' }, ms: 420, delay: 120 },
  { match: '.hero-lede', from: rise, ms: 700, delay: 500 },
  { match: '.hero-actions', from: rise, ms: 600, delay: 640 },
  { match: '.how-bg img', from: { opacity: 0, clipPath: 'inset(100% 0 0 0)' }, ms: 1300 },
  { match: '.stage-list > li', from: { opacity: 0, translate: '-12px 0' }, ms: 450 },
  { match: '.progress-track', from: { clipPath: 'inset(0 100% 0 0)' }, ms: 900, delay: 200 },
  { match: '.score-grid > div', from: { opacity: 0, translate: '0 16px', scale: '.97' }, ms: 600 },
  { match: '.input-card, .score-card, .pane-card, .answer-card, .share-card, .p-card, .analyzed-banner, .next-step, .item-card, .prov-block, .question-card, .sc-section, .before-after, .cp-hero, .cp-questions-head, .cp-reply-bar', from: rise, ms: 650 },
];
const ALL = RULES.map((rule) => rule.match).join(',');
const PARTS = 'h2, h3, p, .input-actions, .reply-actions, .status-badge';
const POPUPS = '.message-dialog, .select-menu';

function play(el: HTMLElement, order: number) {
  const rule = RULES.find((entry) => el.matches(entry.match));
  el.removeAttribute('data-reveal');
  if (!rule) return;
  const delay = (rule.delay ?? 0) + Math.min(order, 5) * 80;
  const run = (node: Element, from: Keyframe, ms: number, wait: number) =>
    node.animate([from, rest], { duration: ms, delay: wait, easing: EASE, fill: 'backwards' });

  if (el.matches('.split')) {
    // Stagger by rendered line, so it follows the natural wrapping at any width.
    const tops: number[] = [];
    el.querySelectorAll<HTMLElement>('.w').forEach((word, i) => {
      if (!tops.includes(word.offsetTop)) tops.push(word.offsetTop);
      run(word.firstElementChild!, { translate: '0 115%' }, rule.ms, delay + tops.indexOf(word.offsetTop) * 110 + i * 18);
    });
    return;
  }
  run(el, rule.from, rule.ms, delay);
  // Children follow their card: heading, text, then actions.
  Array.from(el.querySelectorAll(PARTS))
    .filter((part) => (part.closest(ALL) === el) && !part.matches(ALL) && !part.closest('.split'))
    .slice(0, 6)
    .forEach((part, i) => run(part, { opacity: 0, translate: '0 10px' }, 500, delay + 120 + i * 70));
}

export function initReveal() {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (still.matches || !('IntersectionObserver' in window) || !Element.prototype.animate) return;

  const seen = new WeakSet<Element>();
  const viewport = new IntersectionObserver((entries) => {
    let order = 0;
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      viewport.unobserve(entry.target);
      play(entry.target as HTMLElement, order++);
    });
  }, { threshold: 0.01 });

  const add = (el: Element) => {
    if (seen.has(el)) return;
    seen.add(el);
    el.setAttribute('data-reveal', 'pending');
    viewport.observe(el);
  };
  const scan = (root: Element) => {
    if (root.matches(ALL)) add(root);
    root.querySelectorAll(ALL).forEach(add);
    if (root.matches(POPUPS)) root.animate([{ opacity: 0, translate: '0 8px', scale: '.98' }, { opacity: 1, translate: '0 0', scale: '1' }], { duration: 300, easing: EASE });
  };
  // Picks up content React mounts later: analysis results, stages, dialogs.
  const mounts = new MutationObserver((records) => records.forEach((record) =>
    record.addedNodes.forEach((node) => { if (node instanceof Element) scan(node); })));
  mounts.observe(document.body, { childList: true, subtree: true });
  scan(document.body);

  // Keyboard users must never focus something invisible.
  document.addEventListener('focusin', (event) => {
    for (let el = event.target as Element | null; el; el = el.parentElement) el.removeAttribute('data-reveal');
  });
  still.addEventListener('change', () => {
    mounts.disconnect();
    viewport.disconnect();
    document.querySelectorAll('[data-reveal]').forEach((el) => el.removeAttribute('data-reveal'));
  });
}
