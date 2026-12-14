import { useState } from 'react';
import type { AnalyzeResponse } from '../types';
import {
  LOW_RATE, PAY_PRESETS, TIERS, addOns, buildScope, calibration, confirmedDetails, contingencyPct, dedupeQuestions, download, dueDates, hash, inr,
  isExcluded, parseBudget, payTotal, questionImpacts, readStore, roundQuote, schedule, tierExtras, writeStore, type ScopeStatus, type Tier,
} from '../lib/proposal';
import { EMPTY, EMPTY_PROJECT, buildDoc, buildInternal, validUntil, withRef, type DocInput, type Lang, type Project, type Settings } from '../lib/proposalDoc';
import { encodeShare, shareUrl, whatsappUrl } from '../lib/share';
import { decompose, type Suggestion } from '../lib/decompose';
import { mdToHtml, toHtml } from '../lib/markdown';
import History, { type Version } from './History';
import ProposalAiDraft from './ProposalAiDraft';
import { draftItems, liveDraft, type StoredDraft } from '../lib/aiDraft';
import './proposal.css';

const KEY = 'briefready.proposal.settings';
const load = (): Settings => { try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return EMPTY; } };
const nonNeg = (v: string) => v.trim() === '' || +v >= 0;
const valid = (s: Settings) => !!s.business.trim() && +s.rate > 0 && +s.capacity > 0 && +s.factor > 0
  && [s.review, s.buffer, s.tax, s.contingency, s.revisions, s.validity, s.warranty, s.extraRate].every(nonNeg);
const payOk = (s: Settings) => s.pay.length > 0 && payTotal(s.pay) === 100;
const r1 = (n: number) => Math.round(n * 10) / 10, r2 = (n: number) => Math.round(n * 100) / 100;

const TEXT_FIELDS: [keyof Settings, string][] = [['business', 'Business name'], ['contact', 'Phone or email on the proposal'], ['gstin', 'GSTIN (optional)']];
const NUM_FIELDS: [keyof Settings, string][] = [
  ['rate', 'Hourly rate (₹)'], ['capacity', 'Hours per week'], ['review', 'Client review waits (weeks)'], ['buffer', 'Delivery buffer (%)'],
  ['tax', 'GST (%)'], ['factor', 'Calibration multiplier'], ['contingency', 'Contingency % (blank = from clarity)'],
  ['revisions', 'Revision rounds included'], ['extraRate', 'Extra changes (₹/h, blank = hourly rate)'], ['validity', 'Quote valid for (days)'], ['warranty', 'Free bug-fix window (days)'],
];

export default function ProposalPanel({ result }: { result: AnalyzeResponse }) {
  const text = result.original_text;
  const [saved, setSaved] = useState(load);
  const [draft, setDraft] = useState(saved);
  const [project, setProject] = useState<Project>(() => ({ ...EMPTY_PROJECT, ...readStore<Partial<Project>>('project', text, {}) }));
  const [manual, setManual] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [ideas, setIdeas] = useState<Record<string, (Suggestion & { ok?: boolean })[]>>({});
  const [tier, setTier] = useState<Tier>('Essential');
  const [view, setView] = useState<'client' | 'internal' | 'source'>('client');
  const [link, setLink] = useState('');
  const [cal, setCal] = useState(calibration);
  const [versions, setVersions] = useState<Version[]>(() => readStore<Version[]>('versions', text, []));
  const [over, setOver] = useState<Record<string, { hours?: string; price?: string }>>(() => readStore('overrides', text, {}));

  const [aiDraft, setAiDraft] = useState<StoredDraft | null>(() => readStore<StoredDraft | null>('aidraft', text, null));
  const keepDraft = (next: StoredDraft | null) => { setAiDraft(next); writeStore('aidraft', text, next); };

  const update = (v: Version[]) => { setVersions(v); if (!writeStore('versions', text, v)) setMessage('This browser could not save the version.'); };
  const patchProject = (p: Partial<Project>) => { const next = { ...project, ...p }; setProject(next); writeStore('project', text, next); };
  const edit = (id: string, field: 'hours' | 'price', value: string) => { const next = { ...over, [id]: { ...over[id], [field]: value } }; setOver(next); writeStore('overrides', text, next); };
  const decide = (id: string, status: ScopeStatus | null) => {
    const next = { ...project.status };
    if (status) next[id] = status; else delete next[id];
    patchProject({ status: next });
  };

  const { modules, unmatched } = buildScope(result, project.status);
  const priced = modules.filter((m) => m.status === 'Confirmed');
  const optional = modules.filter((m) => m.status === 'Optional');
  const review = modules.filter((m) => m.status === 'Needs review' || m.status === 'Unconfirmed');
  const questions = dedupeQuestions(result.questions);
  const aiItems = draftItems(result.items, modules, project.status);
  const ai = liveDraft(aiDraft, aiItems, project.lang);
  const extraHours = (id: string): number[] => {
    const ok = (ideas[id] ?? []).filter((x) => x.ok);
    return ok.length ? (['min', 'likely', 'max'] as const).map((k) => ok.reduce((t, x) => t + x[k], 0)) : Array(3).fill(Math.max(0, +(manual[id] ?? 0)));
  };
  const unpriced = unmatched.filter((i) => !(extraHours(i.id)[1] > 0));

  const ready = valid(saved), pays = payOk(saved);
  const rate = ready ? +saved.rate : 0;
  const factor = saved.autoCal && cal && cal.n >= 3 ? Math.min(3, Math.max(0.5, cal.factor)) : +saved.factor > 0 ? +saved.factor : 1;
  const taxed = 1 + (+saved.tax || 0) / 100;
  const cp = saved.contingency.trim() !== '' ? +saved.contingency : contingencyPct(result.score?.risk);
  const cm = 1 + cp / 100;
  const adj = (h: number) => r1(h * factor);
  const cost = (h: number) => adj(h) * rate * taxed;

  // A developer's own hours or fixed price (before tax) replaces the computed value.
  const line = (id: string, name: string, h: number[]) => {
    const o = over[id] ?? {};
    const hours = +(o.hours || 0) > 0 ? Array<number>(3).fill(+o.hours!) : h.map(adj);
    const fixed = !!o.price && +o.price >= 0;
    return { id, name, hours, fixed, amount: hours.map((n) => (fixed ? +o.price! : n * rate)) };
  };
  type Line = ReturnType<typeof line>;
  const base = [...priced.map((m) => line(m.id, m.name, m.hours)), ...unmatched.map((i) => line(i.id, i.label, extraHours(i.id)))];
  const add = (ls: Line[], key: 'hours' | 'amount', n: number) => r2(ls.reduce((t, l) => t + l[key][n], 0));
  const [min, likely, max] = [0, 1, 2].map((n) => add(base, 'hours', n));
  const final = ready && pays && likely > 0 && !questions.length && !unpriced.length && !review.length;
  const withExtras = (t: Tier) => [...base, ...tierExtras(t, modules).map((x) => line(x.id, x.name, x.hours))];
  const lines = final ? withExtras(tier) : base;
  const hrs = add(lines, 'hours', 1);
  const showC = saved.showContingency, scale = showC ? 1 : cm;
  const shown = lines.map((l) => ({ name: l.name, hours: l.hours[1], fixed: l.fixed, amount: r2(l.amount[1] * scale) }));
  const lineSum = r2(shown.reduce((t, l) => t + l.amount, 0));
  const cAmt = showC ? r2(add(lines, 'amount', 1) * (cp / 100)) : 0;
  const exact = (lineSum + cAmt) * taxed, total = roundQuote(exact);
  const tierTotal = (t: Tier) => roundQuote(add(withExtras(t), 'amount', 1) * cm * taxed);
  const build = +saved.capacity > 0 ? hrs / +saved.capacity : 0, buffer = build * ((+saved.buffer || 0) / 100), weeks = build + (+saved.review || 0) + buffer;

  const details = confirmedDetails(result);
  const detected = parseBudget([text, ...details.map(([k, v]) => `${k}: ${v}`)].join('. '));
  const budget = +project.budget > 0 ? +project.budget : detected ?? 0;
  const quoteNow = final ? total : roundQuote(add(base, 'amount', 1) * cm * taxed);
  const over$ = budget > 0 && likely > 0 ? quoteNow - budget : 0;
  const cuts = (() => {
    let need = over$;
    const out: string[] = [];
    for (const l of [...base].filter((x) => !x.id.startsWith('proc-')).sort((a, b) => b.amount[1] - a.amount[1])) {
      if (need <= 0) break;
      out.push(`${l.name} (${inr(r2(l.amount[1] * cm * taxed))})`);
      need -= l.amount[1] * cm * taxed;
    }
    return out;
  })();

  const start = project.start ? new Date(`${project.start}T00:00:00`) : null;
  const dates = dueDates(start, weeks, saved.pay.length);
  const sched = schedule(total, saved.pay).map((p, i) => ({ ...p, due: dates[i] }));
  const end = start ? new Date(start.getTime() + weeks * 7 * 864e5) : null;
  const impactText = (t: string) => questionImpacts(t, modules).map((x) => `${x.name}: +${adj(x.hours[1])} h${ready ? `, +${inr(cost(x.hours[1]))}` : ''}`).join('; ');
  const today = new Date();
  const nonProc = (id: string) => !id.startsWith('proc-');
  const input: DocInput = {
    ai: ai?.accepted ? ai.draft : null,
    lang: project.lang, final, s: saved, p: project, tierName: final && tier !== 'Essential' ? tier : null, today, rate, lines: shown, lineSum,
    contingency: { pct: cp, amount: cAmt, show: showC }, hours: hrs, exact, total, weeks: { build, review: +saved.review || 0, buffer, total: weeks },
    payments: sched, start, end, details,
    included: [...priced.filter((m) => nonProc(m.id)).map((m) => ({ name: m.name, evidence: m.evidence })), ...unmatched.filter((i) => !unpriced.includes(i)).map((i) => ({ name: i.label, evidence: i.quote }))],
    optional: optional.map((m) => { const l = line(m.id, m.name, m.hours); return { name: m.name, hours: l.hours[1], amount: r2(l.amount[1] * scale) }; }),
    excluded: modules.filter((m) => m.status === 'Excluded').map((m) => ({ name: m.name, evidence: m.evidence })),
    decisions: review.map((m) => ({ name: m.name, impact: `+${adj(m.hours[1])} h${ready ? `, +${inr(cost(m.hours[1]))}` : ''}` })),
    questions: questions.map((q) => ({ text: q.text, impact: impactText(q.text) })),
  };
  const core = buildDoc(input), ref = hash(core), doc = withRef(core, ref, project.lang);
  const internal = buildInternal({
    ...input, range: [add(base, 'amount', 0) * cm * taxed, add(base, 'amount', 2) * cm * taxed], hourRange: [min, likely, max], factor, budget,
    tasks: priced.map((m) => ({ name: m.name, tasks: m.tasks })),
    open: [...questions.map((q) => `Question: ${q.text}`), ...unpriced.map((i) => `Unpriced: ${i.label}`), ...review.map((m) => `Decide: ${m.name} (${m.status.toLowerCase()})`)],
  });

  const store = modules.some((m) => ['catalog', 'cart', 'order'].includes(m.id));
  const gapIds = ['hosting', 'seo', 'legal', ...(store ? ['content', 'admin', 'manage'] : [])];
  const gaps = addOns(modules).filter((a) => gapIds.includes(a.id));

  const save = () => {
    if (!valid(draft)) return setMessage('Enter a business name, an hourly rate and weekly hours.');
    if (!payOk(draft)) return setMessage('The payment schedule must add up to 100%.');
    try { localStorage.setItem(KEY, JSON.stringify(draft)); } catch { /* kept for this visit only */ }
    setSaved(draft); setMessage('');
  };
  const applyFactor = (f: number) => {
    const next = { ...saved, factor: String(f) };
    setSaved(next); setDraft(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* kept for this visit only */ }
  };
  const field = (k: keyof Settings, label: string, type: string) => (
    <label key={k}>{label}<input type={type} min={type === 'number' ? 0 : undefined} value={String(draft[k])} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} /></label>
  );
  const setPay = (i: number, p: Partial<{ name: string; pct: number }>) => setDraft({ ...draft, pay: draft.pay.map((x, n) => (n === i ? { ...x, ...p } : x)) });
  const shownDoc = view === 'internal' ? internal : doc;
  const copy = (t: string, done: string) => navigator.clipboard.writeText(t).then(() => setMessage(done), () => setMessage('Copy failed. Select the text instead.'));
  const makeLink = async () => {
    const code = await encodeShare({ v: 1, business: saved.business, contact: saved.contact, total, ref, at: today.toISOString(), validUntil: validUntil(today, saved.validity).toISOString(), doc });
    const url = shareUrl(code);
    setLink(url);
    void copy(url, 'Link copied. It holds the whole proposal, so it works without an account.');
  };
  const checks: [boolean, string][] = [
    [ready && pays, 'Your rate, business name and payment terms are set'],
    [likely > 0, 'There is confirmed work to price'],
    [!questions.length && !unpriced.length && !review.length, `Nothing is still open (${questions.length} questions, ${review.length} modules to decide, ${unpriced.length} unpriced)`],
    [project.approved, 'The client has approved the brief'],
  ];

  return (
    <section className="proposal" aria-label="Proposal">
      <div className="p-card">
        <p className="p-state">{final ? 'Quotation' : 'Preliminary quotation'}</p>
        <p className="p-amount">{!ready ? 'Set your rate to see pricing' : !likely ? 'Pricing pending: resolve the scope questions' : final ? inr(total) : `${inr(add(base, 'amount', 0) * cm * taxed)} – ${inr(add(base, 'amount', 2) * cm * taxed)}`}</p>
        <p>{min}–{max} hours, most likely {likely} (base scope).{!final && ' Covers only confirmed or manually estimated work.'}</p>
        {final && <p>Calculated {inr(exact)}, rounding {total >= exact ? '+' : '−'}{inr(Math.abs(total - exact))}. Contingency {cp}%{saved.contingency.trim() === '' ? ` (set from clarity: ${result.score?.risk ?? 'Medium'} risk)` : ''}.</p>}
        {ready && likely > 0 && <p>Timeline: {build.toFixed(2)} build + {(+saved.review || 0).toFixed(2)} client review + {buffer.toFixed(2)} buffer = {weeks.toFixed(2)} weeks</p>}
        {ready && likely > 0 && rate < LOW_RATE && <p className="p-warn" role="note">At {inr(rate)}/h this quote comes to {inr(quoteNow)} for {hrs} h. Compare your rate with what similar freelancers charge before you send it.</p>}
        {budget > 0 && likely > 0 && (over$ > 0
          ? <p className="p-warn" role="note">{final ? 'Quote' : 'Estimate so far'} is {inr(over$)} over the client budget of {inr(budget)}.{cuts.length > 0 && ` Phase or drop: ${cuts.join(', ')}.`}</p>
          : <p className="p-ok">Within the client budget of {inr(budget)}, with {inr(-over$)} to spare.</p>)}
      </div>

      <div className="p-card">
        <h3>Before you approve</h3>
        <ul className="p-list">{checks.map(([ok, label]) => <li key={label}><span aria-hidden="true">{ok ? '✓' : '○'}</span> <span className="p-sr">{ok ? 'Done: ' : 'To do: '}</span>{label}</li>)}</ul>
        <label className="p-inline"><input type="checkbox" checked={project.approved} onChange={(e) => patchProject({ approved: e.target.checked })} /> The client confirmed the brief (in BriefReady, by email or on a call)</label>
      </div>

      <div className="p-card">
        <h3>{ready ? 'Rate and terms' : 'Setup required: rate and terms'}</h3>
        <div className="p-grid">
          {TEXT_FIELDS.map(([k, l]) => field(k, l, 'text'))}
          {NUM_FIELDS.map(([k, l]) => field(k, l, 'number'))}
        </div>
        <fieldset className="p-pay">
          <legend>How the client pays ({payTotal(draft.pay)}% of 100%)</legend>
          <div className="view-toggle" role="group" aria-label="Payment presets">
            {Object.entries(PAY_PRESETS).map(([n, p]) => <button key={n} type="button" aria-pressed={JSON.stringify(draft.pay) === JSON.stringify(p)} onClick={() => setDraft({ ...draft, pay: p })}>{n}</button>)}
          </div>
          {draft.pay.map((p, i) => (
            <div className="p-edit" key={i}>
              <label>Milestone<input value={p.name} onChange={(e) => setPay(i, { name: e.target.value })} /></label>
              <label>Share (%)<input type="number" min="0" value={p.pct} onChange={(e) => setPay(i, { pct: +e.target.value })} /></label>
              <button type="button" onClick={() => setDraft({ ...draft, pay: draft.pay.filter((_, n) => n !== i) })} aria-label={`Remove ${p.name}`}>Remove</button>
            </div>
          ))}
          <button type="button" onClick={() => setDraft({ ...draft, pay: [...draft.pay, { name: 'New milestone', pct: 0 }] })}>Add payment</button>
        </fieldset>
        <label>Payment details shown to the client (UPI ID or bank account, one per line)<textarea rows={3} value={draft.payTo} onChange={(e) => setDraft({ ...draft, payTo: e.target.value })} /></label>
        <label className="p-inline"><input type="checkbox" checked={draft.showContingency} onChange={(e) => setDraft({ ...draft, showContingency: e.target.checked })} /> Show contingency as its own line (off: folded into each price)</label>
        <label className="p-inline"><input type="checkbox" checked={draft.autoCal} onChange={(e) => setDraft({ ...draft, autoCal: e.target.checked })} /> Use my past accuracy automatically once I have 3 finished projects</label>
        <details><summary>Standard terms in the proposal</summary>
          {(['responsibilities', 'done', 'ownership'] as const).map((k) => <label key={k}>{{ responsibilities: 'Client responsibilities', done: 'Definition of done', ownership: 'Ownership and IP' }[k]}<textarea rows={3} value={draft[k]} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} /></label>)}
        </details>
        <button type="button" className="p-primary" onClick={save}>Save terms</button>
        <p role="status">{message}</p>
      </div>

      <div className="p-card">
        <h3>This project</h3>
        <div className="p-grid">
          <label>Client name<input value={project.client} onChange={(e) => patchProject({ client: e.target.value })} /></label>
          <label>Start date<input type="date" value={project.start} onChange={(e) => patchProject({ start: e.target.value })} /></label>
          <label>Client budget (₹){detected && !project.budget ? `. Found in the request: ${inr(detected)}` : ''}<input type="number" min="0" value={project.budget} placeholder={detected ? String(detected) : ''} onChange={(e) => patchProject({ budget: e.target.value })} /></label>
          <label>Proposal language<select value={project.lang} onChange={(e) => patchProject({ lang: e.target.value as Lang })}><option value="en">English</option><option value="hi">Hinglish</option></select></label>
        </div>
      </div>

      <div className="p-card">
        <h3>Estimate breakdown</h3>
        {modules.map((m) => {
          const l = line(m.id, m.name, m.hours);
          return (
            <details key={m.id} className="p-row" open={m.status === 'Needs review' || m.status === 'Unconfirmed'}>
              <summary><span className="p-name">{m.name}</span><span className="p-pill">{m.status}</span><span className="p-price">{m.status === 'Confirmed' ? `${l.hours[1]} h, ${inr(l.amount[1])}` : m.status === 'Optional' ? `+${inr(l.amount[1])} optional` : '₹0'}</span></summary>
              <p>{m.evidence ? `Client wrote: “${m.evidence}”` : m.note ?? 'No supporting quote.'}</p>
              {nonProc(m.id) && <div className="p-edit" role="group" aria-label={`Decide ${m.name}`}>
                {([['Include in price', 'Confirmed'], ['Make optional', 'Optional'], ['Exclude', 'Excluded']] as const).map(([label, s]) => <button key={s} type="button" aria-pressed={m.status === s} onClick={() => decide(m.id, s)}>{label}</button>)}
                {project.status[m.id] && <button type="button" onClick={() => decide(m.id, null)}>Undo my choice</button>}
              </div>}
              {m.status === 'Confirmed' && <div className="p-edit">
                <label>Hours<input type="number" min="0" placeholder="Auto" value={over[m.id]?.hours ?? ''} onChange={(e) => edit(m.id, 'hours', e.target.value)} /></label>
                <label>Price (₹, before tax)<input type="number" min="0" placeholder="Hours × rate" value={over[m.id]?.price ?? ''} onChange={(e) => edit(m.id, 'price', e.target.value)} /></label>
              </div>}
              <ul className="p-list p-tasks">{m.tasks.map(([task, low, mid, high]) => <li key={task}><span>{task}</span><span>{mid} h ({low}–{high})</span></li>)}</ul>
            </details>
          );
        })}
        {unmatched.map((i) => (
          <div key={i.id}><label>Needs your estimate: {i.label} (hours)
            <input type="number" min="0" value={manual[i.id] ?? ''} onChange={(e) => setManual({ ...manual, [i.id]: e.target.value })} />
            <button type="button" onClick={() => decompose(text, i.label).then(
              (r) => setIdeas((p) => ({ ...p, [i.id]: r.modules.filter((x) => !isExcluded(x.name, modules) && !priced.some((m) => m.name === x.name)) })),
              (e: Error) => setMessage(e.message))}>Suggest a breakdown with AI</button>
          </label>
          {ideas[i.id]?.map((x, n) => (
            <label key={n}><span><input type="checkbox" checked={!!x.ok} onChange={(e) => setIdeas((p) => ({ ...p, [i.id]: p[i.id].map((y, k) => (k === n ? { ...y, ok: e.target.checked } : y)) }))} /> {x.name}: {x.min}–{x.max} h. {x.reason}</span></label>
          ))}
          <div className="p-edit">
            <label>Hours<input type="number" min="0" placeholder="Auto" value={over[i.id]?.hours ?? ''} onChange={(e) => edit(i.id, 'hours', e.target.value)} /></label>
            <label>Price (₹, before tax)<input type="number" min="0" placeholder="Hours × rate" value={over[i.id]?.price ?? ''} onChange={(e) => edit(i.id, 'price', e.target.value)} /></label>
          </div>
          </div>
        ))}
        <p role="status">{message}</p>
      </div>

      {gaps.length > 0 && <div className="p-card">
        <h3>Not discussed yet</h3>
        <p>The request does not mention these. Decide for each one so the client is not surprised later.</p>
        <ul className="p-list">{gaps.map((g) => (
          <li key={g.id}><strong>{g.name}</strong>, {adj(g.hours[1])} h{ready && `, ${inr(cost(g.hours[1]))}`}
            <div className="p-edit" role="group" aria-label={`Decide ${g.name}`}>
              <button type="button" onClick={() => decide(g.id, 'Confirmed')}>Include in price</button>
              <button type="button" onClick={() => decide(g.id, 'Optional')}>Offer as optional extra</button>
              <button type="button" onClick={() => decide(g.id, 'Excluded')}>Add to exclusions</button>
            </div></li>))}</ul>
      </div>}

      {details.length > 0 && <div className="p-card"><h3>Confirmed details</h3><ul className="p-list">{details.map(([k, v], n) => <li key={n}><strong>{k}</strong><br />{v}</li>)}</ul></div>}

      {questions.length > 0 && <div className="p-card"><h3>Ask the client</h3>
        <ul className="p-list">{questions.map((q) => { const t = impactText(q.text); return <li key={q.key}>{q.text}{t && <><br /><small>Price impact: {t}</small></>}</li>; })}</ul></div>}

      <details className="p-card">
        <summary>Price of possible add-ons</summary>
        <ul className="p-list">{addOns(modules).map((a) => <li key={a.id}>{a.name}: +{adj(a.hours[1])} h{ready && `, +${inr(cost(a.hours[1]))}`}</li>)}</ul>
      </details>

      {likely > 0 && <fieldset className="p-card">
        <legend>Package options{!final && ' (preliminary until the quote is final)'}</legend>
        {(Object.keys(TIERS) as Tier[]).map((t) => (
          <label key={t}><span><input type="radio" name="tier" disabled={!final} checked={tier === t} onChange={() => setTier(t)} /> {t}: {inr(tierTotal(t))}{tierExtras(t, modules).length > 0 && ` (adds ${tierExtras(t, modules).map((x) => x.name).join(', ')})`}{budget > 0 && `, ${tierTotal(t) <= budget ? 'fits' : 'over'} the budget`}</span></label>
        ))}
      </fieldset>}

      <ProposalAiDraft items={aiItems} lang={project.lang} value={ai} stale={!!aiDraft && !ai} onChange={keepDraft} />

      <div className="p-card">
        <div className="p-head">
          <h3>{view === 'internal' ? 'Internal breakdown' : 'Client preview'}</h3>
          <div className="view-toggle" role="group" aria-label="Preview view">
            {([['client', 'Client view'], ['internal', 'Internal'], ['source', 'Source']] as const).map(([v, l]) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>{l}</button>)}
          </div>
        </div>
        {!ready || !likely ? <p>Save your rate and terms and price at least one item to see the preview.</p>
          : view === 'source' ? <pre>{doc}</pre>
          : <div className="p-preview" dangerouslySetInnerHTML={{ __html: mdToHtml(shownDoc) }} />}
        {ready && likely > 0 && <button type="button" onClick={() => download('internal-breakdown.md', internal, 'text/markdown')}>Download internal breakdown</button>}
        {final ? <>
          <button type="button" onClick={() => void copy(doc, 'Copied.')}>Copy proposal</button>
          <button type="button" onClick={() => download('proposal.md', doc, 'text/markdown')}>Markdown</button>
          <button type="button" onClick={() => download('proposal.html', toHtml(doc, saved.business), 'text/html')}>HTML</button>
          <button type="button" onClick={() => { const w = window.open(''); if (!w) return setMessage('Allow pop-ups to print.'); w.document.write(toHtml(doc, saved.business)); w.document.close(); w.print(); }}>Print / PDF</button>
          <button type="button" onClick={() => void makeLink()}>Copy client link</button>
          <a className="p-button" href={whatsappUrl(saved.contact.includes('@') ? '' : saved.contact, `Hi${project.client.trim() ? ` ${project.client.trim()}` : ''}, here is the proposal for your project: ${link || '(tap “Copy client link” first)'}`)} target="_blank" rel="noreferrer" aria-disabled={!link} onClick={(e) => { if (!link) { e.preventDefault(); setMessage('Create the client link first.'); } }}>Send on WhatsApp</a>
          <button type="button" disabled={!project.approved} onClick={() => update([...versions, { at: today.toLocaleString('en-IN'), total, hours: hrs, raw: r1(hrs / factor), rate, tax: +saved.tax || 0, ref, doc, changes: [] }])}>Approve version</button>
          {!project.approved && <p>Tick “The client confirmed the brief” above to approve a version.</p>}
          {link && <p>Client link: <input readOnly value={link} aria-label="Client link" onFocus={(e) => e.currentTarget.select()} /></p>}
          <p role="status">{message}</p></> : <p>Copy, export and approval unlock once every blocker above is resolved.</p>}
      </div>

      <History versions={versions} update={update} request={text} cal={cal} onLog={() => setCal(calibration())} onApplyFactor={applyFactor} />
    </section>
  );
}
