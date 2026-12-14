import type { EvidenceItem } from '../types';
import { hash, type Module, type ScopeStatus } from './proposal';
import type { Lang } from './proposalDoc';

export interface Draft { summary: string; assumptions: string[]; exclusions: string[] }
export interface StoredDraft { key: string; accepted: boolean; draft: Draft }

/** Confirmed items, minus any the sender has since moved out of scope in the estimate. */
export function draftItems(items: EvidenceItem[], modules: Module[], overrides: Record<string, ScopeStatus>) {
  const off = modules.filter((m) => overrides[m.id] && overrides[m.id] !== 'Confirmed').map((m) => m.evidence);
  return items.filter((item) => item.status === 'Confirmed' && !(item.quote && off.includes(item.quote)));
}

export const draftKey = (items: EvidenceItem[], lang: Lang) =>
  hash(JSON.stringify([lang, items.map((i) => [i.label, i.polarity, i.quote, i.team_note])]));

/** A draft written for different facts is never shown or sent. */
export const liveDraft = (stored: StoredDraft | null, items: EvidenceItem[], lang: Lang) =>
  stored && stored.key === draftKey(items, lang) ? stored : null;

export const toLines = (value: string) => value.split('\n').map((line) => line.trim()).filter(Boolean);

export function draftNote(error: string | null): string {
  if (!error) return '';
  if (error === 'no_key') return 'AI drafting is off (no_key). The proposal below is unchanged.';
  if (error === 'http_429') return 'AI rate limit, try again shortly (http_429).';
  if (error === 'no_confirmed_items') return 'Nothing is confirmed yet, so there is nothing to draft from.';
  if (error.startsWith('new_') || error === 'link' || error === 'length') return `The draft failed the server check (${error}) and was discarded.`;
  return `AI drafting failed (${error}). The proposal below is unchanged.`;
}
