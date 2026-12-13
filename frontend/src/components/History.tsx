import { useState } from 'react';
import { download, roundQuote } from '../lib/proposal';

export interface Version { at: string; total: number; hours: number; rate: number; doc: string; actual?: string; changes: { text: string; hours: number; amount: number }[] }
const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export default function History({ versions, update }: { versions: Version[]; update: (v: Version[]) => void }) {
  const [text, setText] = useState('');
  const [hours, setHours] = useState('');
  const done = versions.filter((v) => +(v.actual ?? 0) > 0);
  const factor = done.length ? done.reduce((t, v) => t + +v.actual! / v.hours, 0) / done.length : null;
  const last = versions.length - 1;
  const patch = (i: number, p: Partial<Version>) => update(versions.map((v, n) => (n === i ? { ...v, ...p } : v)));
  const add = () => {
    if (!text.trim() || !(+hours > 0)) return;
    patch(last, { changes: [...versions[last].changes, { text: text.trim(), hours: +hours, amount: roundQuote(+hours * versions[last].rate) }] });
    setText(''); setHours('');
  };
  if (!versions.length) return null;
  return (
    <>
      <div className="p-card">
        <h3>Approved versions</h3>
        {versions.map((v, i) => (
          <article className="p-version" key={i}>
            <header><strong>Version {i + 1}</strong><strong>{inr(v.total)}</strong></header>
            <small>{v.at} · {v.hours} h</small>
            <div className="p-actions">
              <label>Actual hours after delivery<input type="number" min="0" value={v.actual ?? ''} onChange={(e) => patch(i, { actual: e.target.value })} /></label>
              <button type="button" onClick={() => download(`proposal-v${i + 1}.md`, v.doc, 'text/markdown')}>Download</button>
            </div>
          </article>
        ))}
        {factor && <p>Calibration: your work took {factor.toFixed(2)}× the estimate. Set this as the multiplier in Rate and terms.</p>}
      </div>
      <div className="p-card">
        <h3>Change orders (version {last + 1})</h3>
        <ul className="p-list">{versions[last].changes.map((c, i) => <li key={i}>{c.text}: {c.hours} h, {inr(c.amount)} before tax</li>)}</ul>
        <div className="p-actions">
          <label className="p-grow">New work requested<input value={text} onChange={(e) => setText(e.target.value)} /></label>
          <label>Hours<input type="number" min="0" value={hours} onChange={(e) => setHours(e.target.value)} /></label>
          <button type="button" onClick={add}>Add change order</button>
        </div>
        {versions[last].changes.length > 0 && <button type="button" onClick={() => download('change-order.md', ['# Change order', ...versions[last].changes.map((c) => `- ${c.text}: ${inr(c.amount)} (before tax)`)].join('\n'), 'text/markdown')}>Download change order</button>}
      </div>
    </>
  );
}
