import type { AnalyzeResponse } from '../types';
import { dedupeQuestions, type Answered } from './proposal';

/** Demo only: answers every open question with sample data. Exclusions stay excluded. */
export function resolveDemo(result: AnalyzeResponse): Answered {
  const groups = new Set<string>();
  const items = result.items
    // where the client gave conflicting values, keep the first
    .filter((item) => !item.group_id || (!groups.has(item.group_id) && !!groups.add(item.group_id)))
    .map((item) => ({
      ...item,
      status: 'Confirmed' as const,
      polarity: item.polarity === 'undecided' ? item.suggested_reading === 'excluded' ? 'excluded' as const : 'required' as const : item.polarity,
      flags: [],
      questions: [],
      team_note: item.questions.length ? `Demo answer: ${item.questions[0].suggested_default || 'Sample value'}` : item.team_note,
    }));
  return {
    ...result,
    items,
    questions: [],
    answers: dedupeQuestions(result.questions).map((q) => ({ question: q.text, answer: q.suggested_default || 'Sample value' })),
    score: { confirmed: items.length, total: items.length, vague_terms: 0, conflicts: 0, flagged: 0, undecided: 0, risk: 'Low' },
  };
}
