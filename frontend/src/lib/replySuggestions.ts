import type { EvidenceItem, Polarity, ReplySuggestion } from '../types';

export function aiReplyNote(status: 'used' | 'skipped' | 'failed', error: string | null, found: number, rejected: number): string {
  if (status === 'skipped') return '';
  if (error === 'no_key') return 'AI matching is off (no_key). Only the rules were used.';
  if (error === 'http_429') return 'AI rate limit, try again shortly (http_429). The rules result is shown.';
  if (status === 'failed') return `AI matching failed (${error}). The rules result is shown.`;
  const dropped = rejected ? ` ${rejected} proposal(s) failed the server check and were dropped.` : '';
  return `${found ? `${found} AI draft(s) to review. Nothing changes until you accept one.` : 'AI found no further answers.'}${dropped}`;
}

/** The open item a draft still applies to, if any. */
export function draftTarget(items: EvidenceItem[], draft: ReplySuggestion) {
  return items.find((item) => item.id === draft.item_id && item.status !== 'Confirmed'
    && item.questions.some((question) => question.key === draft.question_id));
}

/** A person accepts a draft, or records their own wording for it. */
export function applySuggestion(items: EvidenceItem[], draft: ReplySuggestion, edited?: { answer: string; polarity: Polarity }): EvidenceItem[] {
  const target = draftTarget(items, draft);
  const answer = edited ? edited.answer.trim() : draft.quote;
  // A draft the gates warned about cannot be accepted as it stands.
  if (!target || !answer || (!edited && draft.warnings.length)) return items;
  const remaining = target.questions.filter((question) => question.key !== draft.question_id);
  const settled = remaining.length === 0;
  const note = edited ? `Client confirmation: ${answer} (reply: “${draft.quote}”)` : `Accepted AI-matched reply: “${draft.quote}”`;
  return items
    // Other open items that only asked this same question are merged into the answered one.
    .filter((item) => item === target || item.status === 'Confirmed' || !item.questions.length
      || !item.questions.every((question) => question.key === draft.question_id))
    .map((item) => item !== target ? item : {
      ...item,
      label: `${item.label.replace(/^Vague: /, 'Clarified: ')}: ${answer}`,
      status: settled ? 'Confirmed' as const : 'Unclear' as const,
      polarity: edited ? edited.polarity : draft.polarity,
      quote: draft.quote,
      start: -1,
      end: -1,
      source: 'Client reply',
      reason: 'A person reviewed the client’s reply and recorded this answer.',
      team_note: note,
      edited: Boolean(edited),
      questions: remaining,
      flags: settled ? [] : item.flags,
      suggested_reading: settled ? null : item.suggested_reading,
      group_id: settled ? null : item.group_id,
      condition: settled ? null : item.condition,
    });
}

export function rewriteNote(error: string | null, made: number, rejected: number): string {
  if (error === 'no_key') return 'AI rewriting is off (no_key). Your questions are unchanged.';
  if (error === 'http_429') return 'AI rate limit, try again shortly (http_429). Your questions are unchanged.';
  if (error) return `AI rewriting failed (${error}). Your questions are unchanged.`;
  const dropped = rejected ? ` ${rejected} failed the server check and kept the original.` : '';
  return `${made ? `${made} rewrite(s) to review.` : 'No rewrites to review.'}${dropped}`;
}
