import { describe, expect, it } from 'vitest';
import type { EvidenceItem, ReplySuggestion } from '../types';
import { aiReplyNote, applySuggestion, rewriteNote } from './replySuggestions';

const question = (key: string) => ({ key, text: key, why: '', suggested_default: '', priority: 2 });
const item = (id: string, keys: string[]): EvidenceItem => ({
  id, key: 'budget', label: 'Budget', kind: 'missing', status: 'Missing', polarity: 'undecided', quote: null, start: null, end: null,
  source: 'Checklist', reason: '', flags: [], questions: keys.map(question), suggested_reading: null, group_id: null, condition: null, edited: false, team_note: null,
});
const draft: ReplySuggestion = { question_id: 'budget', question: 'Budget?', item_id: 'a', label: 'Budget', quote: '40 hazaar', polarity: 'required', warnings: [] };

describe('reply drafts', () => {
  it('confirms only the matched item and keeps the client quote', () => {
    const [done, other] = applySuggestion([item('a', ['budget']), item('b', ['pages'])], draft);
    expect([done.status, done.quote, done.source]).toEqual(['Confirmed', '40 hazaar', 'Client reply']);
    expect(other.status).toBe('Missing');
  });
  it('stays unclear while another question is open', () => {
    expect(applySuggestion([item('a', ['budget', 'condition-a'])], draft)[0].status).toBe('Unclear');
  });
  it('will not accept a warned draft, but a person can record an answer', () => {
    const items = [item('a', ['budget'])];
    const warned = { ...draft, warnings: ['unsure'] };
    expect(applySuggestion(items, warned)).toBe(items);
    expect(applySuggestion(items, warned, { answer: 'None yet', polarity: 'excluded' })[0].polarity).toBe('excluded');
  });
  it('reports error codes without hiding them', () => {
    expect(aiReplyNote('failed', 'http_429', 0, 0)).toContain('try again shortly');
    expect(aiReplyNote('failed', 'timeout', 0, 0)).toContain('timeout');
  });
});

describe('rewrite status', () => {
  it('names the error and says rejected rewrites kept the original', () => {
    expect(rewriteNote('no_key', 0, 0)).toContain('no_key');
    expect(rewriteNote(null, 2, 1)).toContain('1 failed the server check');
  });
});
