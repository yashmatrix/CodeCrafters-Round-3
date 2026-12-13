import type { AnalyzeResponse, EvidenceItem } from '../types';
import features from '../data/features.json';
import processes from '../data/processes.json';
import presets from '../data/presets.json';

export type ScopeStatus = 'Confirmed' | 'Needs review' | 'Excluded' | 'Optional' | 'Unconfirmed';
export type Task = [string, number, number, number];
export interface Module { id: string; name: string; status: ScopeStatus; hours: [number, number, number]; evidence: string | null; tasks: Task[]; note?: string }
interface Feature { id: string; name: string; match: string; weak?: string; unless?: string; addon?: boolean; tasks: Task[] }

const sum = (tasks: Task[]) => [1, 2, 3].map((n) => tasks.reduce((t, x) => t + (x[n] as number), 0)) as [number, number, number];
const CATALOG = (features as unknown as Feature[]).map((f) => ({
  id: f.id, name: f.name, tasks: f.tasks, hours: sum(f.tasks), addon: !!f.addon,
  re: new RegExp(f.match, 'i'),
  weak: f.weak ? new RegExp(f.weak, 'i') : null,
  unless: f.unless ? new RegExp(f.unless, 'i') : null,
}));
type Cat = (typeof CATALOG)[number];
const PROCESSES = processes as unknown as { id: string; name: string; when: string; tasks: Task[] }[];

/** Negation words. A bare "no" does not count in "No. of pages" or "no of products". */
const NEG_BEFORE = /\b(?:no(?![.:]|\s+of\b)|not|don'?t|do not|never|without|exclude[ds]?|skip|nahi|nahin|nhi|nahee|mat|bina)\b/i;
/** Hinglish puts the negation after the thing: "payment gateway nahi chahiye". */
const NEG_AFTER = /^\W*(?:\w+\W+){0,2}?(?:nahi|nahin|nhi|nahee|not (?:needed|required|necessary|wanted)|isn'?t (?:needed|required))\b/i;
const COD_ONLY = /\b(only|sirf|bas)\b[^.]*\b(cod|cash on delivery)\b|\b(cod|cash on delivery)\b[^.]*\bonly\b/i;
const LATER = /\b(optional|later|phase 2|baad me[in]*)\b/i;
const clauses = (text: string) => text.split(/[.!?;,\n]+|\bbut\b|\blekin\b|\bpar\b/i).map((c) => c.trim()).filter(Boolean);
const textOf = (i: EvidenceItem) => `${i.label} ${i.quote ?? ''}`;

/** A generic word like "website" only counts when the request is not clearly about something else. */
function locate(c: Cat, text: string, whole: string): RegExpExecArray | null {
  const m = c.re.exec(text);
  if (m) return m;
  return c.weak && !(c.unless && c.unless.test(whole)) ? c.weak.exec(text) : null;
}
const hits = (c: Cat, text: string, whole: string) => !!locate(c, text, whole);
/** Only a negation close to the mention counts, so a "no" elsewhere in the clause cannot exclude it. */
function isNegated(c: Cat, clause: string, whole: string) {
  const m = locate(c, clause, whole);
  if (!m) return false;
  return NEG_BEFORE.test(clause.slice(Math.max(0, m.index - 28), m.index)) || NEG_AFTER.test(clause.slice(m.index + m[0].length));
}

export function buildScope(result: AnalyzeResponse, statusOver: Record<string, ScopeStatus> = {}): { modules: Module[]; unmatched: EvidenceItem[] } {
  const whole = result.original_text;
  const parts = clauses(whole);
  const modules: Module[] = [];
  for (const c of CATALOG) {
    if (c.addon) continue;
    const items = result.items.filter((i) => i.kind !== 'missing' && hits(c, textOf(i), whole));
    const mentions = parts.filter((p) => hits(c, p, whole));
    const codOnly = c.id === 'gateway' && COD_ONLY.test(whole);
    if (!items.length && !mentions.length && !codOnly) continue;
    // A reviewer's edit overrides the original wording; otherwise any exclusion wins.
    const edited = items.find((i) => i.edited && i.status === 'Confirmed');
    const no = mentions.find((p) => isNegated(c, p, whole));
    let status: ScopeStatus;
    if (edited) status = edited.polarity === 'excluded' ? 'Excluded' : 'Confirmed';
    else if (no || codOnly || items.some((i) => i.polarity === 'excluded')) status = 'Excluded';
    else if (mentions.some((p) => LATER.test(p))) status = 'Optional';
    else if (!items.length) status = 'Unconfirmed';
    else if (items.every((i) => i.status === 'Confirmed' && i.polarity === 'required' && !i.flags.length)) status = 'Confirmed';
    else status = 'Needs review';
    modules.push({ id: c.id, name: c.name, status, hours: c.hours, tasks: c.tasks, evidence: edited?.quote ?? no ?? items.find((i) => i.quote)?.quote ?? mentions[0] ?? null });
  }
  const unmatched = result.items.filter((i) =>
    (i.kind === 'deliverable' || i.kind === 'feature') && i.polarity !== 'excluded' && !CATALOG.some((c) => hits(c, textOf(i), whole)));
  // Built-in requests: the preset's usual features count once every question is answered.
  const preset = presets.find((p) => p.request === whole.trim());
  const resolved = !!preset && !result.questions.length;
  for (const c of CATALOG) {
    if (!preset?.features.includes(c.id)) continue;
    const found = modules.find((m) => m.id === c.id);
    if (!found) modules.push({ id: c.id, name: c.name, hours: c.hours, tasks: c.tasks, status: resolved ? 'Confirmed' : 'Unconfirmed', evidence: null, note: 'Assumed by the demo preset, not stated by the client.' });
    else if (resolved && found.status !== 'Excluded' && found.status !== 'Optional') found.status = 'Confirmed';
  }
  // The developer's own decisions win over everything detected above.
  for (const [id, status] of Object.entries(statusOver)) {
    const found = modules.find((m) => m.id === id);
    if (found) { found.status = status; found.note = found.note ?? 'Set by you.'; continue; }
    const c = CATALOG.find((x) => x.id === id);
    if (c) modules.push({ id, name: c.name, status, hours: c.hours, tasks: c.tasks, evidence: null, note: 'Added by you.' });
  }
  if (modules.some((m) => m.status === 'Confirmed')) {
    const step = (when: string): Module[] => PROCESSES.filter((p) => p.when === when).map((p) => ({
      id: p.id, name: p.name, status: 'Confirmed', hours: sum(p.tasks), tasks: p.tasks, evidence: null, note: 'Standard project step.',
    }));
    modules.splice(0, 0, ...step('before'));
    modules.push(...step('after'));
  }
  return { modules, unmatched: resolved ? [] : unmatched };
}

export const addOns = (modules: Module[]) =>
  CATALOG.filter((c) => !modules.some((m) => m.id === c.id)).map((c) => ({ id: c.id, name: c.name, hours: c.hours }));
export const catalogOptions = CATALOG.map((c) => ({ id: c.id, name: c.name, hours: c.hours[1] }));

const INTENTS = [/budget|price range|afford|cost/i, /deadline|timeline|by when|launch date/i, /platform|android|ios\b/i, /content|photos|images|copy\b/i, /design|colou?r|style/i, /payment|razorpay|upi/i, /role|who (will )?(use|log)/i];
export function dedupeQuestions<T extends { key: string; text: string }>(questions: T[]): T[] {
  const seen = new Set<string>();
  return questions.filter((q) => {
    const n = INTENTS.findIndex((r) => r.test(q.text));
    const k = n < 0 ? q.key : `intent-${n}`;
    return !seen.has(k) && !!seen.add(k);
  });
}

/** Which unpriced modules an answer to a question could add to the quote. */
const IMPACTS: [RegExp, string[]][] = [
  [/payment|\bpay\b|razorpay|upi|gateway|cash on delivery|\bcod\b/i, ['gateway', 'cod', 'whatsapp']],
  [/admin|manage (the )?orders|who (will )?(manage|update)|dashboard/i, ['admin', 'manage']],
  [/log ?in|account|sign ?up|register/i, ['auth']],
  [/receipt|invoice|reconcil/i, ['receipts']],
  [/domain|hosting|\bhost\b/i, ['hosting']],
  [/\bseo\b|search engine|google rank/i, ['seo']],
  [/images|photos|content|product (data|details|list)/i, ['content']],
  [/privacy|terms|policy/i, ['legal']],
  [/booking|appointment/i, ['bookings']],
  [/\bchat\b/i, ['chat']],
];
export interface Impact { id: string; name: string; hours: [number, number, number] }
export function questionImpacts(text: string, modules: Module[]): Impact[] {
  const ids = new Set<string>();
  for (const [re, list] of IMPACTS) if (re.test(text)) list.forEach((i) => ids.add(i));
  return CATALOG.filter((c) => ids.has(c.id) && !modules.some((m) => m.id === c.id && (m.status === 'Confirmed' || m.status === 'Excluded')))
    .map((c) => ({ id: c.id, name: c.name, hours: c.hours }));
}

export const TIERS = { Essential: [] as string[], Enhanced: ['manage', 'admin'], Advanced: ['manage', 'admin', 'gateway', 'receipts', 'auth'] };
export type Tier = keyof typeof TIERS;
const PAYMENT = ['gateway', 'cod', 'whatsapp'];
/** Paid extras for a tier. Anything excluded or already priced stays out; a store with no payment method gets cash on delivery suggested. */
export function tierExtras(tier: Tier, modules: Module[]) {
  const blocked = (id: string) => modules.some((m) => m.id === id && (m.status === 'Excluded' || m.status === 'Confirmed'));
  const ids = TIERS[tier].filter((id) => !blocked(id));
  const store = modules.some((m) => ['catalog', 'cart', 'order'].includes(m.id));
  const payment = modules.some((m) => PAYMENT.includes(m.id) && m.status === 'Confirmed');
  if (store && !payment && !ids.some((id) => PAYMENT.includes(id)) && !blocked('cod')) ids.push('cod');
  return CATALOG.filter((c) => ids.includes(c.id)).map((c) => ({ id: c.id, name: c.name, hours: c.hours }));
}
export const isExcluded = (name: string, modules: Module[]) =>
  modules.some((m) => m.status === 'Excluded' && !!CATALOG.find((c) => c.id === m.id)?.re.test(name));

export function download(name: string, content: string, type: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

export const inr = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
export const roundQuote = (amount: number) => Math.round(amount / 100) * 100;
/** Rough guard only: a rate under this gets a "check your rate" hint. It is not a market benchmark. */
export const LOW_RATE = 300;
export const contingencyPct = (risk?: 'Low' | 'Medium' | 'High') => ({ Low: 5, Medium: 10, High: 20 })[risk ?? 'Medium'];

/* ---------- payment schedule and dates ---------- */
export interface Pay { name: string; pct: number }
export const PAY_PRESETS: Record<string, Pay[]> = {
  '40 / 30 / 30': [{ name: 'On signing', pct: 40 }, { name: 'On design approval', pct: 30 }, { name: 'On launch', pct: 30 }],
  '50 / 50': [{ name: 'On signing', pct: 50 }, { name: 'On launch', pct: 50 }],
  'All upfront': [{ name: 'On signing', pct: 100 }],
};
export const payTotal = (pays: Pay[]) => Math.round(pays.reduce((t, p) => t + (+p.pct || 0), 0) * 100) / 100;
/** Splits a total by percentage; the last instalment absorbs rounding so the parts always add up. */
export function schedule(total: number, pays: Pay[]) {
  let left = total;
  return pays.map((p, i) => {
    const amount = i === pays.length - 1 ? left : Math.round((total * (+p.pct || 0)) / 100);
    left -= amount;
    return { ...p, amount };
  });
}
/** First payment on the start date, last on delivery, the rest spread evenly between. */
export function dueDates(start: Date | null, weeks: number, n: number): (Date | null)[] {
  return Array.from({ length: n }, (_, i) => {
    if (!start) return null;
    const d = new Date(start);
    d.setDate(d.getDate() + (n === 1 ? 0 : Math.round((weeks * 7 * i) / (n - 1))));
    return d;
  });
}

/* ---------- budget ---------- */
const UNIT: Record<string, number> = { k: 1e3, thousand: 1e3, lakh: 1e5, lakhs: 1e5, lac: 1e5, lacs: 1e5 };
/** Finds an amount in a sentence that talks about the budget: "Budget ₹40,000", "budget 1.5 lakh". */
export function parseBudget(text: string): number | null {
  const money = /(?:₹|\brs\.?|\binr)\s*([\d,]+(?:\.\d+)?)\s*(k|thousand|lakhs?|lacs?)?\b|\b([\d,]+(?:\.\d+)?)\s*(k|thousand|lakhs?|lacs?)?\s*(?:rupees|\brs\b|\binr\b)|\bbudget\b\D{0,12}([\d,]+(?:\.\d+)?)\s*(k|thousand|lakhs?|lacs?)?/i;
  for (const sentence of text.split(/(?<!\bRs)\.(?!\d)|[\n;]/i).filter((s) => /budget|afford|spend/i.test(s))) {
    const m = money.exec(sentence);
    if (!m) continue;
    const num = +(m[1] ?? m[3] ?? m[5]).replace(/,/g, '');
    const unit = (m[2] ?? m[4] ?? m[6] ?? '').toLowerCase();
    const value = num * (UNIT[unit] ?? 1);
    if (value > 0) return Math.round(value);
  }
  return null;
}

/* ---------- local storage, keyed by a short hash so edited wording cannot orphan data ---------- */
export const hash = (s: string) => { let h = 5381; for (const ch of s) h = ((h * 33) ^ ch.codePointAt(0)!) >>> 0; return h.toString(36); };
export function readStore<T>(kind: string, text: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`briefready.${kind}.${hash(text)}`) ?? localStorage.getItem(`briefready.${kind}.${text}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
}
export function writeStore(kind: string, text: string, value: unknown): boolean {
  try { localStorage.setItem(`briefready.${kind}.${hash(text)}`, JSON.stringify(value)); return true; } catch { return false; }
}

/* ---------- calibration across every finished project ---------- */
const CAL_KEY = 'briefready.calibration';
export interface Sample { id: string; est: number; actual: number }
const samples = (): Sample[] => { try { return JSON.parse(localStorage.getItem(CAL_KEY) ?? '[]'); } catch { return []; } };
export function logSample(s: Sample) {
  const all = samples().filter((x) => x.id !== s.id);
  if (s.est > 0 && s.actual > 0) all.push(s);
  try { localStorage.setItem(CAL_KEY, JSON.stringify(all)); } catch { /* kept for this visit only */ }
}
export function calibration(): { factor: number; n: number } | null {
  const all = samples();
  const est = all.reduce((t, x) => t + x.est, 0);
  return est > 0 ? { factor: all.reduce((t, x) => t + x.actual, 0) / est, n: all.length } : null;
}

export type Answered = AnalyzeResponse & { answers?: { question: string; answer: string }[] };

/** What has been settled: demo answers, plus confirmed facts from the request or client replies. */
export function confirmedDetails(result: Answered): [string, string][] {
  const demo = (result.answers ?? []).map((a): [string, string] => [a.question, `${a.answer} (sample answer)`]);
  const facts = result.items
    .filter((i) => i.status === 'Confirmed' && ['number', 'decision', 'constraint', 'missing'].includes(i.kind) && !i.team_note?.startsWith('Demo answer'))
    .map((i): [string, string] => [i.label, i.quote ?? i.team_note ?? '']);
  return [...demo, ...facts.filter(([, value]) => value)];
}
