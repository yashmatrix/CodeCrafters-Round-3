import LZString from 'lz-string';
import type { ClientQuestion, EvidenceItem } from '../types';

export type ShareMode = 'brief' | 'questions' | 'full';
export interface ShareBrief { title: string; items: EvidenceItem[] }

/** Short keys keep the link small: text, priority, why it matters, suggested default. */
export interface ShareQuestion { t: string; p: number; w: string; s: string }

export interface SharePayload {
  v: 1;
  title: string;
  brief: string[];
  checklist: string[];
  questions: ShareQuestion[];
}

export const MAX_LINK = 6000;
const MAX_FRAGMENT = 20000;
const TBC = 'To be confirmed';

const oneLine = (value: string) => value.replace(/\s+/g, ' ').trim();
const labelOf = (item: EvidenceItem) => oneLine(item.label.replace(/^Vague:\s*/i, ''));

/** A fact may be shown to the client only if it is confirmed and unflagged. */
const isSettled = (item: EvidenceItem) =>
  item.status === 'Confirmed' && item.flags.length === 0;

export const flaggedCount = (items: EvidenceItem[]) => items.filter((item) => item.flags.length > 0).length;

// Only labels are read from items: quotes, notes, reasons, flags and scores never leave the app.
function briefLines(items: EvidenceItem[]): string[] {
  const settled = items.filter(isSettled);
  const excluded = settled.filter((i) => i.polarity === 'excluded');
  const included = settled.filter((i) => i.polarity !== 'excluded');
  const sections: [string, string[]][] = [
    ['Deliverables', included.filter((i) => i.kind === 'deliverable').map(labelOf)],
    ['In scope', included.filter((i) => i.kind === 'feature').map(labelOf)],
    ['Out of scope', excluded.map(labelOf)],
    ['Dates, numbers and decisions', included.filter((i) => i.kind !== 'deliverable' && i.kind !== 'feature').map(labelOf)],
    [TBC, items.filter((i) => !isSettled(i)).map((i) => `${labelOf(i)}: ${TBC}`)],
  ];
  return sections.flatMap(([title, values]) =>
    values.length ? [`## ${title}`, ...[...new Set(values)].map((value) => `- ${value}`)] : []);
}

function checklistLines(items: EvidenceItem[]): string[] {
  return items.map((item) => {
    if (!isSettled(item)) return `- [ ] ${labelOf(item)}: ${TBC}`;
    return `- [x] ${labelOf(item)}${item.polarity === 'excluded' ? ' (not included)' : ''}`;
  });
}

export interface ShareDrafts { brief: string; checklist: string }

// A draft bullet reads "label _(client: “quote”)_ (our note: …)". Only the label may leave the app.
const NOTE = / \(our note: [\s\S]*\)$/;
const EVIDENCE = / _\([\s\S]*?\)_/;
const cleanLine = (line: string) => line.replace(NOTE, '').replace(EVIDENCE, '').trimEnd();
const isSub = (line: string) => line.length >= 2 && line.startsWith('_') && line.endsWith('_');

function itemFor(title: string, items: EvidenceItem[]) {
  const wanted = oneLine(title);
  const base = wanted.replace(/ \(\d+\)$/, '');
  return items.find((i) => oneLine(i.label) === wanted) ?? items.find((i) => oneLine(i.label) === base);
}
const unsure = (item?: EvidenceItem) => !!item && item.flags.length > 0;

/**
 * The brief the team sees, made safe for the client: same sections and order, answers included,
 * but no title or intro, no client quotes, no team notes, and nothing unsettled stated as fact.
 */
export function briefLinesFromDraft(draft: string, items: EvidenceItem[]): string[] {
  const groups: { title: string; lines: string[] }[] = [{ title: '', lines: [] }];
  for (const raw of draft.split('\n')) {
    if (!raw.trim() || raw.startsWith('# ') || isSub(raw)) continue;
    if (raw.startsWith('## ')) { groups.push({ title: raw.slice(3), lines: [] }); continue; }
    let line = cleanLine(raw);
    if (!line.replace(/^-\s*/, '').trim()) continue;
    const item = itemFor(groups[groups.length - 1].title, items);
    if (line === '- Confirmed' && unsure(item)) line = `- ${TBC}`;
    line = line.replace(/^- Answer \(sample\): /, '- Answer: ');
    groups[groups.length - 1].lines.push(line);
  }
  return groups.filter((g) => g.lines.length).flatMap((g) => [...(g.title ? [`## ${g.title}`] : []), ...g.lines]);
}

export function checklistLinesFromDraft(draft: string, items: EvidenceItem[]): string[] {
  return draft.split('\n').flatMap((raw) => {
    if (!raw.trim() || raw.startsWith('# ') || isSub(raw)) return [];
    const match = /^- \[([ x])\] ([\s\S]*)$/.exec(raw);
    if (!match) return [cleanLine(raw)];
    const [, mark, body] = match;
    const tagged = /^([\s\S]*?)(?: \((excluded|to be confirmed)\))?$/.exec(body);
    const label = (tagged?.[1] ?? body).trim();
    if (!label) return [];
    const tag = tagged?.[2] ?? '';
    if (mark === 'x' && !tag && unsure(itemFor(label, items))) return [`- [ ] ${label} (to be confirmed)`];
    return [`- [${mark}] ${label}${tag ? ` (${tag})` : ''}`];
  });
}

const toShareQuestions = (questions: ClientQuestion[]): ShareQuestion[] =>
  questions.filter((q) => q.text.trim()).map((q) => ({
    t: oneLine(q.text), p: q.priority, w: oneLine(q.why), s: oneLine(q.suggested_default),
  }));

const plain = (line: string) => line.replace(/^## /, '\n').replace(/^- \[x\] /, '- Done: ').replace(/^- \[ \] /, '- Open: ');

function questionLines(questions: ShareQuestion[]): string[] {
  if (!questions.length) return ['No open questions.'];
  return questions.flatMap((q, i) => [`${i + 1}. ${q.t}`, ...(q.s ? [`   Suggested: ${q.s}`] : [])]);
}

/** Pure: everything a client can receive is built here. */
export function buildShareText(mode: ShareMode, brief: ShareBrief, questions: ClientQuestion[], checklist: EvidenceItem[], drafts?: ShareDrafts) {
  // With drafts, the client gets what the Brief and Checklist tabs show, so answers and hand edits stay in step.
  const briefOut = drafts?.brief.trim() ? briefLinesFromDraft(drafts.brief, brief.items) : briefLines(brief.items);
  const checklistOut = drafts?.checklist.trim() ? checklistLinesFromDraft(drafts.checklist, checklist) : checklistLines(checklist);
  const payload: SharePayload = {
    v: 1,
    title: oneLine(brief.title),
    brief: mode === 'questions' ? [] : briefOut,
    checklist: mode === 'full' ? checklistOut : [],
    questions: mode === 'brief' ? [] : toShareQuestions(questions),
  };
  const blocks: [string, string[]][] = [];
  if (mode !== 'questions') blocks.push(['Project brief', payload.brief]);
  if (mode === 'full') blocks.push(['Deliverables checklist', payload.checklist]);
  if (mode !== 'brief') blocks.push(['Questions for you', questionLines(payload.questions)]);

  const text = blocks.map(([title, lines]) => `${title}\n${lines.map(plain).join('\n')}`).join('\n\n');
  const markdown = blocks.map(([title, lines]) => `# ${title}\n${lines.join('\n')}`).join('\n\n');
  return { text, markdown, payload };
}

export const checklistText = (payload: SharePayload) =>
  ['Deliverables checklist', ...payload.checklist.map(plain)].join('\n');

export const encodePayload = (payload: SharePayload) =>
  LZString.compressToEncodedURIComponent(JSON.stringify(payload));

export const shareLink = (origin: string, payload: SharePayload) => `${origin}/share#d=${encodePayload(payload)}`;

const isStrings = (value: unknown): value is string[] => Array.isArray(value) && value.every((v) => typeof v === 'string');

/** Returns null for anything that is not a well-formed payload. Never throws. */
export function decodeFragment(hash: string): SharePayload | null {
  try {
    if (!hash.startsWith('#d=') || hash.length > MAX_FRAGMENT) return null;
    let data = hash.slice(3);
    if (data.includes('%')) data = decodeURIComponent(data); // some apps re-encode "$" and "+"
    const value = JSON.parse(LZString.decompressFromEncodedURIComponent(data) || '');
    if (value?.v !== 1 || typeof value.title !== 'string' || !isStrings(value.brief) || !isStrings(value.checklist)) return null;
    const ok = Array.isArray(value.questions) && value.questions.every((q: Partial<ShareQuestion> | null) =>
      typeof q?.t === 'string' && typeof q.w === 'string' && typeof q.s === 'string' && [1, 2, 3].includes(q.p as number));
    return ok ? (value as SharePayload) : null;
  } catch {
    return null;
  }
}

export function formatAnswers(questions: ShareQuestion[], answers: string[]): string {
  return questions.flatMap((q, i) => {
    const answer = oneLine(answers[i] || '');
    return answer ? [`Q${i + 1}: ${q.t}\nA${i + 1}: ${answer}`] : [];
  }).join('\n');
}

/**
 * The reply parser matches keywords anywhere in the text, so question lines must not
 * reach it. Keeps only the answers from a "Q1: … A1: …" reply; other text is unchanged.
 */
export function answersFromReply(reply: string): string {
  if (!/^\s*Q\d+:/m.test(reply) || !/^\s*A\d+:/m.test(reply)) return reply;
  return reply.split('\n')
    .filter((line) => !/^\s*Q\d+:/.test(line))
    .map((line) => line.replace(/^\s*A\d+:\s*/, ''))
    .join('\n').trim();
}
