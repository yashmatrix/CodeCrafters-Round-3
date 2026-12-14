/** The same limit the question rewrite endpoint accepts. */
const MAX_QUESTION_CHARS = 500;

const marker = (term: string) => `By “${term}”, do you mean`;

export const hasOptions = (question: string, term: string) => question.includes(marker(term));

/** The client question with the choices added, or null if it would be too long or nothing is left to add. */
export function withOptions(question: string, term: string, options: string[]): string | null {
  const lines = options.map((option) => option.trim()).filter(Boolean);
  if (!lines.length || hasOptions(question, term)) return null;
  const next = `${question.trim()} ${marker(term)}: ${lines.map((line, i) => `(${i + 1}) ${line}`).join('; ')}; or something else?`;
  return next.length <= MAX_QUESTION_CHARS ? next : null;
}

export function optionsNote(error: string | null, dropped: number): string {
  if (!error) return dropped ? `${dropped} option(s) failed the server check and were dropped.` : '';
  if (error === 'no_key') return 'AI options are off (no_key). Ask the client with the question below, or add a confirmation note.';
  if (error === 'http_429') return 'AI rate limit, try again shortly (http_429).';
  if (error === 'too_few_options' || error === 'wrong_item') return `The AI options failed the server check (${error}) and were discarded.`;
  return `AI options failed (${error}). Nothing changed.`;
}
