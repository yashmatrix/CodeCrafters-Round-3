import type { AnalyzeResponse, EvidenceItem } from '../types';
import features from '../data/features.json';
import processes from '../data/processes.json';
import presets from '../data/presets.json';

export type ScopeStatus = 'Confirmed' | 'Needs review' | 'Excluded' | 'Optional' | 'Unconfirmed';
export interface Module { id: string; name: string; status: ScopeStatus; hours: [number, number, number]; evidence: string | null; tasks: Task[]; note?: string }

type Task = [string, number, number, number];
const sum = (tasks: Task[]) => [1, 2, 3].map((n) => tasks.reduce((t, x) => t + (x[n] as number), 0)) as [number, number, number];
const CATALOG = features.map((f) => [f.id, f.name, new RegExp(f.match, 'i'), sum(f.tasks as Task[]), f.tasks as Task[]] as const);
const NEGATION = /\b(no|not|don'?t|do not|never|without|exclude[ds]?|skip|nahi|nahin|nahee|nhi|mat|bina)\b/i;
const COD_ONLY = /\b(only|sirf|bas)\b[^.]*\b(cod|cash on delivery)\b|\b(cod|cash on delivery)\b[^.]*\bonly\b/i;
const LATER = /\b(optional|later|phase 2|baad me[in]*)\b/i;
const clauses = (text: string) => text.split(/[.!?;,\n]+|\bbut\b|\blekin\b|\bpar\b|\baur\b|\band\b/i).map((c) => c.trim()).filter(Boolean);
const textOf = (i: EvidenceItem) => `${i.label} ${i.quote ?? ''}`;

export function buildScope(result: AnalyzeResponse): { modules: Module[]; unmatched: EvidenceItem[] } {
  const parts = clauses(result.original_text);
  const modules: Module[] = [];
  for (const [id, name, match, hours, tasks] of CATALOG) {
    const items = result.items.filter((i) => i.kind !== 'missing' && match.test(textOf(i)));
    const mentions = parts.filter((c) => match.test(c));
    const codOnly = id === 'gateway' && COD_ONLY.test(result.original_text);
    if (!items.length && !mentions.length && !codOnly) continue;
    // A reviewer's edit overrides the original wording; otherwise any exclusion wins.
    const edited = items.find((i) => i.edited && i.status === 'Confirmed');
    const no = mentions.find((c) => NEGATION.test(c));
    let status: ScopeStatus;
    if (edited) status = edited.polarity === 'excluded' ? 'Excluded' : 'Confirmed';
    else if (no || codOnly || items.some((i) => i.polarity === 'excluded')) status = 'Excluded';
    else if (mentions.some((c) => LATER.test(c))) status = 'Optional';
    else if (!items.length) status = 'Unconfirmed';
    else if (items.every((i) => i.status === 'Confirmed' && i.polarity === 'required' && !i.flags.length)) status = 'Confirmed';
    else status = 'Needs review';
    modules.push({ id, name, status, hours, tasks, evidence: edited?.quote ?? no ?? items.find((i) => i.quote)?.quote ?? mentions[0] ?? null });
  }
  const unmatched = result.items.filter((i) =>
    (i.kind === 'deliverable' || i.kind === 'feature') && i.polarity !== 'excluded' && !CATALOG.some((c) => c[2].test(textOf(i))));
  // Built-in requests: the preset's usual features count once every question is answered.
  const preset = presets.find((p) => p.request === result.original_text.trim());
  const resolved = !!preset && !result.questions.length;
  for (const [id, name, , hours, tasks] of CATALOG) {
    if (!preset?.features.includes(id)) continue;
    const found = modules.find((m) => m.id === id);
    if (!found) modules.push({ id, name, hours, tasks, status: resolved ? 'Confirmed' : 'Unconfirmed', evidence: null, note: 'Assumed by the demo preset, not stated by the client.' });
    else if (resolved && found.status !== 'Excluded' && found.status !== 'Optional') found.status = 'Confirmed';
  }
  if (modules.some((m) => m.status === 'Confirmed')) {
    const step = (when: string): Module[] => processes.filter((p) => p.when === when).map((p) => ({
      id: p.id, name: p.name, status: 'Confirmed', hours: sum(p.tasks as Task[]), tasks: p.tasks as Task[], evidence: null, note: 'Standard project step.',
    }));
    modules.splice(0, 0, ...step('before'));
    modules.push(...step('after'));
  }
  return { modules, unmatched: resolved ? [] : unmatched };
}

export const addOns = (modules: Module[]) =>
  CATALOG.filter(([id]) => !modules.some((m) => m.id === id)).map(([id, name, , hours]) => ({ id, name, hours }));

const INTENTS = [/budget|price range|afford|cost/i, /deadline|timeline|by when|launch date/i, /platform|android|ios\b/i, /content|photos|images|copy\b/i, /design|colou?r|style/i, /payment|razorpay|upi/i, /role|who (will )?(use|log)/i];
export function dedupeQuestions<T extends { key: string; text: string }>(questions: T[]): T[] {
  const seen = new Set<string>();
  return questions.filter((q) => {
    const n = INTENTS.findIndex((r) => r.test(q.text));
    const k = n < 0 ? q.key : `intent-${n}`;
    return !seen.has(k) && !!seen.add(k);
  });
}

export const TIERS = { Essential: [] as string[], Enhanced: ['manage', 'admin'], Advanced: ['manage', 'admin', 'gateway', 'receipts', 'auth'] };
export type Tier = keyof typeof TIERS;
/** Paid extras for a tier. Anything the client excluded stays out. */
export const tierExtras = (tier: Tier, modules: Module[]) =>
  CATALOG.filter(([id]) => TIERS[tier].includes(id) && !modules.some((m) => m.id === id && (m.status === 'Excluded' || m.status === 'Confirmed')))
    .map(([id, name, , hours]) => ({ id, name, hours }));
export const isExcluded = (name: string, modules: Module[]) =>
  modules.some((m) => m.status === 'Excluded' && CATALOG.find((c) => c[0] === m.id)![2].test(name));

export function download(name: string, content: string, type: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
export const toHtml = (md: string) =>
  `<!doctype html><meta charset="utf-8"><title>Proposal</title><body style="font:16px Inter,sans-serif;max-width:720px;margin:40px auto;white-space:pre-wrap">${md.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</body>`;

export const roundQuote = (amount: number) => Math.round(amount / 100) * 100;
export function milestones(total: number) {
  const a = Math.round(total * 0.4), b = Math.round(total * 0.3);
  return [['Advance', a], ['Midway', b], ['On delivery', total - a - b]] as const;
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
