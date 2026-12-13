import { useState } from 'react';
import type { AnalyzeResponse } from '../types';
import { addOns, buildScope, dedupeQuestions, milestones, roundQuote } from '../lib/proposal';
import { TIERS, type Tier, tierExtras, isExcluded, download, confirmedDetails } from '../lib/proposal';
import { decompose, type Suggestion } from '../lib/decompose';
import { mdToHtml, toHtml } from '../lib/markdown';
import History, { type Version } from './History';
import './proposal.css';

const EMPTY = { business: '', rate: '', capacity: '30', review: '0.5', buffer: '15', tax: '0', factor: '1' };
const LABELS: Record<keyof typeof EMPTY, string> = { business: 'Business name', rate: 'Hourly rate (₹)', capacity: 'Hours per week', review: 'Client review waits (weeks)', buffer: 'Delivery buffer (%)', tax: 'Tax (%)', factor: 'Calibration multiplier' };
const KEY = 'briefready.proposal.settings';
const load = () => { try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } as typeof EMPTY; } catch { return EMPTY; } };
const valid = (s: typeof EMPTY) => !!s.business.trim() && +s.rate > 0 && +s.capacity > 0 && +s.factor > 0 && [s.review, s.buffer, s.tax].every((v) => +v >= 0);
const inr = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export default function ProposalPanel({ result }: { result: AnalyzeResponse }) {
  const [saved, setSaved] = useState(load);
  const [draft, setDraft] = useState(saved);
  const [open, setOpen] = useState(() => !valid(saved));
  const [manual, setManual] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');

  const [ideas, setIdeas] = useState<Record<string, (Suggestion & { ok?: boolean })[]>>({});
  const [tier, setTier] = useState<Tier>('Essential');
  const storeKey = `briefready.versions.${result.original_text}`;
  const [versions, setVersions] = useState<Version[]>(() => { try { return JSON.parse(localStorage.getItem(storeKey) ?? '[]'); } catch { return []; } });
  const update = (v: Version[]) => { setVersions(v); try { localStorage.setItem(storeKey, JSON.stringify(v)); } catch { setMessage('This browser could not save the version.'); } };

  const overKey = `briefready.overrides.${result.original_text}`;
  const [over, setOver] = useState<Record<string, { hours?: string; price?: string }>>(() => { try { return JSON.parse(localStorage.getItem(overKey) ?? '{}'); } catch { return {}; } });
  const edit = (id: string, field: 'hours' | 'price', value: string) => {
    const next = { ...over, [id]: { ...over[id], [field]: value } };
    setOver(next);
    try { localStorage.setItem(overKey, JSON.stringify(next)); } catch { /* kept for this visit only */ }
  };
  const [source, setSource] = useState(false);

  const { modules, unmatched } = buildScope(result);
  const priced = modules.filter((m) => m.status === 'Confirmed');
  const factor = +saved.factor > 0 ? +saved.factor : 1;
  const accepted = (id: string) => (ideas[id] ?? []).filter((x) => x.ok);
  const extraHours = (id: string): number[] => accepted(id).length
    ? (['min', 'likely', 'max'] as const).map((k) => accepted(id).reduce((t, x) => t + x[k], 0))
    : Array(3).fill(Math.max(0, +(manual[id] ?? 0)));
  const questions = dedupeQuestions(result.questions);
  const unpriced = unmatched.filter((i) => !(extraHours(i.id)[1] > 0));
  const review = modules.filter((m) => m.status === 'Needs review');
  const ready = valid(saved);
  const rate = ready ? +saved.rate : 0;
  const taxed = 1 + +saved.tax / 100;
  const money = (h: number) => h * rate * taxed;
  // A developer's own hours or fixed price (before tax) replaces the computed value.
  const line = (id: string, name: string, h: number[]) => {
    const o = over[id] ?? {};
    const hours = +(o.hours || 0) > 0 ? Array<number>(3).fill(+o.hours!) : h.map((n) => Math.round(n * factor * 10) / 10);
    const fixed = !!o.price && +o.price >= 0;
    return { id, name, hours, fixed, amount: hours.map((n) => (fixed ? +o.price! : n * rate)) };
  };
  const base = [...priced.map((m) => line(m.id, m.name, m.hours)), ...unmatched.map((i) => line(i.id, i.label, extraHours(i.id)))];
  type Line = (typeof base)[number];
  const add = (lines: Line[], key: 'hours' | 'amount', n: number) => Math.round(lines.reduce((t, l) => t + l[key][n], 0) * 100) / 100;
  const [min, likely, max] = [0, 1, 2].map((n) => add(base, 'hours', n));
  const final = ready && likely > 0 && !questions.length && !unpriced.length && !review.length;
  const withExtras = (t: Tier) => [...base, ...tierExtras(t, modules).map((x) => line(x.id, x.name, x.hours))];
  const lines = final ? withExtras(tier) : base;
  const hrs = add(lines, 'hours', 1), subtotal = add(lines, 'amount', 1);
  const exact = subtotal * taxed, total = roundQuote(exact);
  const build = hrs / +saved.capacity, buffer = build * (+saved.buffer / 100);
  const cell = (t: string) => t.replace(/\|/g, '\\|').replace(/\n/g, ' ');

  const details = confirmedDetails(result);
  const doc = [
    `# ${final ? 'Proposal' : 'Preliminary proposal'} from ${saved.business}`,
    ...(final ? [] : ['Draft only. Open items may change this price.']),
    ...(details.length ? ['## Confirmed details', details.map(([k, v]) => `- ${k}: ${v}`.replace(/\n/g, ' ')).join('\n')] : []),
    '## Price breakdown',
    ['| Item | Hours | Rate | Amount |', '|---|---|---|---|',
      ...lines.map((l) => `| ${cell(l.name)} | ${l.hours[1]} | ${l.fixed ? 'Fixed price' : `${inr(rate)}/h`} | ${inr(l.amount[1])} |`)].join('\n'),
    ['| Summary | Amount |', '|---|---|', `| Subtotal (${hrs} h) | ${inr(subtotal)} |`, `| Tax (${+saved.tax}%) | ${inr(exact - subtotal)} |`,
      `| Rounding | ${total >= exact ? '+' : '−'}${inr(Math.abs(total - exact))} |`, `| **Final price** | **${inr(total)}** |`].join('\n').replace(/\*\*/g, ''),
    '## Payment schedule', milestones(total).map(([n, v]) => `- ${n}: ${inr(v)}`).join('\n'),
    '## Timeline', `Estimated duration: ${(build + +saved.review + buffer).toFixed(1)} weeks`,
    '## Not included',
    modules.filter((m) => m.status !== 'Confirmed' && !lines.some((l) => l.id === m.id)).map((m) => `- ${m.name} (${m.status.toLowerCase()})`).join('\n') || 'Nothing listed.',
  ].join('\n\n');

  const save = () => {
    if (!valid(draft)) return setMessage('Enter a business name, an hourly rate and weekly hours.');
    try { localStorage.setItem(KEY, JSON.stringify(draft)); } catch { /* kept for this visit only */ }
    setSaved(draft); setOpen(false); setMessage('');
  };

  return (
    <section className="proposal" aria-label="Proposal">
      <div className="p-card">
        <p className="p-eyebrow">{final ? '✓ Quotation' : '⚠ Preliminary'}</p>
        <p className="p-amount">{!ready ? 'Set your rate to see pricing' : !likely ? 'Pricing pending: resolve the scope questions' : final ? inr(total) : `${inr(add(base, 'amount', 0) * taxed)} – ${inr(add(base, 'amount', 2) * taxed)}`}</p>
        <p>{min}–{max} hours, most likely {likely} (base scope).{!final && ' Covers only confirmed or manually estimated work.'}</p>
        {final && <p>Calculated {inr(exact)}, rounding {total >= exact ? '+' : '−'}{inr(Math.abs(total - exact))}</p>}
        {ready && likely > 0 && <p>Timeline: {build.toFixed(2)} build + {(+saved.review).toFixed(2)} client review + {buffer.toFixed(2)} buffer = {(build + +saved.review + buffer).toFixed(2)} weeks</p>}
        {!final && <p>To approve: {questions.length} open questions, {review.length} modules to review, {unpriced.length} unpriced items.</p>}
      </div>

      <details className="p-card" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary>{ready ? 'Rate and terms' : 'Setup required: rate and terms'}</summary>
        <div className="p-grid">
          {(Object.keys(LABELS) as (keyof typeof EMPTY)[]).map((k) => (
            <label key={k}>{LABELS[k]}
              <input type={k === 'business' ? 'text' : 'number'} min="0" value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} />
            </label>
          ))}
        </div>
        <button type="button" onClick={save}>Save terms</button>
        <p role="status">{message}</p>
      </details>

      <div className="p-card">
        <h3>Estimate breakdown</h3>
        {modules.map((m) => (
          <details key={m.id} className="p-row">
            <summary><span className="p-name">{m.name}</span><span className="p-pill">{m.status}</span><span className="p-price">{m.status === 'Confirmed' ? `${line(m.id, m.name, m.hours).hours[1]} h · ${inr(line(m.id, m.name, m.hours).amount[1])}` : '₹0'}</span></summary>
            <p>{m.evidence ? `Client wrote: “${m.evidence}”` : m.note ?? 'No supporting quote.'}</p>
            {m.status === 'Confirmed' && <div className="p-edit">
              <label>Hours<input type="number" min="0" placeholder="Auto" value={over[m.id]?.hours ?? ''} onChange={(e) => edit(m.id, 'hours', e.target.value)} /></label>
              <label>Price (₹, before tax)<input type="number" min="0" placeholder="Hours × rate" value={over[m.id]?.price ?? ''} onChange={(e) => edit(m.id, 'price', e.target.value)} /></label>
            </div>}
            <ul className="p-list p-tasks">{m.tasks.map(([task, low, mid, high]) => <li key={task}><span>{task}</span><span>{mid} h ({low}–{high})</span></li>)}</ul>
          </details>
        ))}
        {unmatched.map((i) => (
          <div key={i.id}><label>Needs your estimate: {i.label} (hours)
            <input type="number" min="0" value={manual[i.id] ?? ''} onChange={(e) => setManual({ ...manual, [i.id]: e.target.value })} />
            <button type="button" onClick={() => decompose(result.original_text, i.label).then(
              (r) => setIdeas((p) => ({ ...p, [i.id]: r.modules.filter((x) => !isExcluded(x.name, modules) && !priced.some((m) => m.name === x.name)) })),
              (e: Error) => setMessage(e.message))}>Suggest a breakdown with AI</button>
          </label>
          {ideas[i.id]?.map((x, n) => (
            <label key={n}><span><input type="checkbox" checked={!!x.ok} onChange={(e) => setIdeas((p) => ({ ...p, [i.id]: p[i.id].map((y, k) => (k === n ? { ...y, ok: e.target.checked } : y)) }))} /> {x.name}: {x.min}–{x.max} h. {x.reason}</span></label>
          ))}
          <p role="status">{message}</p>
          <div className="p-edit">
              <label>Hours<input type="number" min="0" placeholder="Auto" value={over[i.id]?.hours ?? ''} onChange={(e) => edit(i.id, 'hours', e.target.value)} /></label>
              <label>Price (₹, before tax)<input type="number" min="0" placeholder="Hours × rate" value={over[i.id]?.price ?? ''} onChange={(e) => edit(i.id, 'price', e.target.value)} /></label>
            </div>
          </div>
        ))}
      </div>

      {details.length > 0 && <div className="p-card"><h3>Confirmed details</h3><ul className="p-list">{details.map(([k, v], n) => <li key={n}><strong>{k}</strong><br />{v}</li>)}</ul></div>}

      {questions.length > 0 && <div className="p-card"><h3>Ask the client</h3><ul className="p-list">{questions.map((q) => <li key={q.key}>{q.text}</li>)}</ul></div>}

      <details className="p-card">
        <summary>Price of possible add-ons</summary>
        <ul className="p-list">{addOns(modules).map((a) => <li key={a.id}>{a.name}: +{a.hours[1]} h{ready && `, +${inr(money(a.hours[1]))}`}</li>)}</ul>
      </details>

      {final && <fieldset className="p-card">
        <legend>Package</legend>
        {(Object.keys(TIERS) as Tier[]).map((t) => (
          <label key={t}><span><input type="radio" name="tier" checked={tier === t} onChange={() => setTier(t)} /> {t}: {inr(roundQuote(add(withExtras(t), 'amount', 1) * taxed))}{tierExtras(t, modules).length > 0 && ` (adds ${tierExtras(t, modules).map((x) => x.name).join(', ')})`}</span></label>
        ))}
      </fieldset>}

      <div className="p-card">
        <div className="p-head">
          <h3>Client preview</h3>
          <div className="view-toggle" role="group" aria-label="Preview view">
            <button type="button" aria-pressed={!source} onClick={() => setSource(false)}>Preview</button>
            <button type="button" aria-pressed={source} onClick={() => setSource(true)}>Source</button>
          </div>
        </div>
        {!ready || !likely ? <p>Save your rate and terms and price at least one item to see the preview.</p>
          : source ? <pre>{doc}</pre>
          : <div className="p-preview" dangerouslySetInnerHTML={{ __html: mdToHtml(doc) }} />}
        {final ? <><button type="button" onClick={() => navigator.clipboard.writeText(doc).then(() => setMessage('Copied.'), () => setMessage('Copy failed. Select the text instead.'))}>Copy proposal</button>{' '}
          <button type="button" onClick={() => download('proposal.md', doc, 'text/markdown')}>Markdown</button>{' '}
          <button type="button" onClick={() => download('proposal.html', toHtml(doc), 'text/html')}>HTML</button>{' '}
          <button type="button" onClick={() => { const w = window.open(''); if (!w) return setMessage('Allow pop-ups to print.'); w.document.write(toHtml(doc)); w.document.close(); w.print(); }}>Print / PDF</button>{' '}
          <button type="button" onClick={() => update([...versions, { at: new Date().toLocaleString('en-IN'), total, hours: hrs, rate: rate * 1, doc, changes: [] }])}>Approve version</button><p role="status">{message}</p></> : <p>Copy, export and approval unlock once every blocker above is resolved.</p>}
      </div>

      <History versions={versions} update={update} />
    </section>
  );
}
