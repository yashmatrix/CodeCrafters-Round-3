import { useState } from 'react';
import { catalogOptions, download, hash, inr, logSample } from '../lib/proposal';
import { decompose } from '../lib/decompose';
import { lineDiff } from '../lib/diff';
import { parseAcceptance } from '../lib/share';

export interface Change { text: string; hours: number; amount: number; total?: number }
export interface Version {
  at: string; total: number; hours: number; rate: number; doc: string; changes: Change[];
  actual?: string; ref?: string; raw?: number; tax?: number; accepted?: { by: string; at: string };
}
interface Props {
  versions: Version[]; update: (v: Version[]) => void; request: string;
  cal: { factor: number; n: number } | null; onLog: () => void; onApplyFactor: (factor: number) => void;
}

export default function History({ versions, update, request, cal, onLog, onApplyFactor }: Props) {
  const [text, setText] = useState('');
  const [hours, setHours] = useState('');
  const [note, setNote] = useState('');
  const [pasted, setPasted] = useState('');
  const [compare, setCompare] = useState<number | null>(null);
  const last = versions.length - 1;
  const patch = (i: number, p: Partial<Version>) => update(versions.map((v, n) => (n === i ? { ...v, ...p } : v)));
  const taxOf = (v: Version) => 1 + (v.tax ?? 0) / 100;

  const setActual = (i: number, value: string) => {
    patch(i, { actual: value });
    const v = versions[i];
    logSample({ id: `${hash(request)}:${v.ref ?? i}`, est: v.raw ?? v.hours, actual: +value });
    onLog();
  };
  const add = () => {
    if (!text.trim() || !(+hours > 0)) return;
    const v = versions[last];
    const amount = Math.round(+hours * v.rate);
    patch(last, { changes: [...v.changes, { text: text.trim(), hours: +hours, amount, total: Math.round(amount * taxOf(v)) }] });
    setText(''); setHours(''); setNote('');
  };
  const pick = (id: string) => {
    const o = catalogOptions.find((c) => c.id === id);
    if (o) { setText(o.name); setHours(String(o.hours)); setNote('Typical hours for this module. Adjust if needed.'); }
  };
  const suggest = () => {
    if (!text.trim()) return setNote('Describe the new work first.');
    setNote('Asking AI…');
    decompose(request, text.trim()).then(
      (r) => { const h = r.modules.reduce((t, m) => t + m.likely, 0); setHours(String(Math.round(h * 10) / 10)); setNote(`AI breakdown: ${r.modules.map((m) => `${m.name} ${m.likely} h`).join(', ')}.`); },
      (e: Error) => setNote(e.message),
    );
  };
  const record = () => {
    const a = parseAcceptance(pasted);
    const i = a ? versions.findIndex((v) => v.ref === a.ref) : -1;
    if (!a) return setNote('That does not look like an acceptance message.');
    if (i < 0) return setNote(`No saved version has reference ${a.ref}.`);
    patch(i, { accepted: { by: a.by, at: a.at } });
    setPasted(''); setNote(`Recorded: version ${i + 1} accepted by ${a.by}.`);
  };
  const changeDoc = () => {
    const v = versions[last], rows = v.changes;
    const net = rows.reduce((t, c) => t + c.amount, 0), gross = rows.reduce((t, c) => t + (c.total ?? c.amount), 0);
    return [`# Change order for version ${last + 1}${v.ref ? ` (ref ${v.ref})` : ''}`,
      ['| Work | Hours | Amount |', '|---|---|---|', ...rows.map((c) => `| ${c.text.replace(/\|/g, '\\|')} | ${c.hours} | ${inr(c.amount)} |`)].join('\n'),
      [`| | Amount |`, '|---|---|', `| Subtotal | ${inr(net)} |`, ...(v.tax ? [`| GST (${v.tax}%) | ${inr(gross - net)} |`] : []), `| Total | ${inr(gross)} |`].join('\n'),
      'Approval: this work starts once the client confirms in writing.'].join('\n\n');
  };
  if (!versions.length) return null;
  return (
    <>
      <div className="p-card">
        <h3>Approved versions</h3>
        {versions.map((v, i) => (
          <article className="p-version" key={i}>
            <header><strong>Version {i + 1}{v.accepted && ' · accepted'}</strong><strong>{inr(v.total)}</strong></header>
            <small>{v.at} · {v.hours} h{v.ref && ` · ref ${v.ref}`}</small>
            {v.accepted && <p className="p-ok">Accepted by {v.accepted.by}{v.accepted.at && `, ${v.accepted.at}`}. Based on the client's own message, not a signature.</p>}
            <div className="p-actions">
              <label>Actual hours after delivery<input type="number" min="0" value={v.actual ?? ''} onChange={(e) => setActual(i, e.target.value)} /></label>
              <button type="button" onClick={() => download(`proposal-v${i + 1}.md`, v.doc, 'text/markdown')}>Download</button>
              {i > 0 && <button type="button" aria-pressed={compare === i} onClick={() => setCompare(compare === i ? null : i)}>What changed since version {i}</button>}
            </div>
            {compare === i && (
              <ul className="p-list p-diff" aria-label={`Changes from version ${i} to version ${i + 1}`}>
                {lineDiff(versions[i - 1].doc, v.doc).filter((l) => l.kind !== 'same' && l.text.trim()).map((l, n) => <li key={n} className={`p-${l.kind}`}><span aria-hidden="true">{l.kind === 'add' ? '+ ' : '− '}</span><span className="p-sr">{l.kind === 'add' ? 'Added: ' : 'Removed: '}</span>{l.text}</li>)}
              </ul>
            )}
          </article>
        ))}
        {cal && (
          <p>Across {cal.n} finished project{cal.n === 1 ? '' : 's'}, your work took {cal.factor.toFixed(2)}× the estimate.{' '}
            <button type="button" onClick={() => onApplyFactor(Math.round(cal.factor * 100) / 100)}>Use {cal.factor.toFixed(2)}× as my multiplier</button></p>
        )}
        <div className="p-actions">
          <label className="p-grow">Client sent an acceptance message? Paste it here<textarea rows={3} value={pasted} onChange={(e) => setPasted(e.target.value)} /></label>
          <button type="button" onClick={record} disabled={!pasted.trim()}>Record acceptance</button>
        </div>
      </div>
      <div className="p-card">
        <h3>Change orders (version {last + 1})</h3>
        <ul className="p-list">{versions[last].changes.map((c, i) => <li key={i}>{c.text}: {c.hours} h, {inr(c.amount)}{versions[last].tax ? ` + GST = ${inr(c.total ?? c.amount)}` : ''}</li>)}</ul>
        <div className="p-actions">
          <label>Start from a module
            <select value="" onChange={(e) => pick(e.target.value)}><option value="">Choose…</option>{catalogOptions.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.hours} h)</option>)}</select></label>
          <label className="p-grow">New work requested<input value={text} onChange={(e) => setText(e.target.value)} /></label>
          <label>Hours<input type="number" min="0" value={hours} onChange={(e) => setHours(e.target.value)} /></label>
          <button type="button" onClick={suggest}>Suggest hours with AI</button>
          <button type="button" onClick={add}>Add change order</button>
        </div>
        <p role="status">{note}</p>
        {versions[last].changes.length > 0 && <button type="button" onClick={() => download('change-order.md', changeDoc(), 'text/markdown')}>Download change order</button>}
      </div>
    </>
  );
}
