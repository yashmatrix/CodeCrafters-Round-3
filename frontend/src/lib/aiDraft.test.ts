import { describe, expect, it } from 'vitest';
import type { EvidenceItem } from '../types';
import { draftItems, draftKey, draftNote, liveDraft } from './aiDraft';

const item = (status: EvidenceItem['status'], quote: string) => ({ status, quote, label: quote, polarity: 'required', team_note: null }) as EvidenceItem;
const items = [item('Confirmed', 'blog'), item('Unclear', 'chat'), item('Confirmed', 'gallery')];

describe('AI proposal draft', () => {
  it('sends confirmed items only, without ones the sender took out of scope', () => {
    const modules = [{ id: 'blog', name: 'Blog', status: 'Excluded' as const, hours: [1, 2, 3] as [number, number, number], evidence: 'blog', tasks: [] }];
    expect(draftItems(items, modules, { blog: 'Excluded' }).map((i) => i.quote)).toEqual(['gallery']);
  });
  it('drops a draft when the facts or language change', () => {
    const stored = { key: draftKey(items, 'en'), accepted: true, draft: { summary: 's', assumptions: [], exclusions: [] } };
    expect(liveDraft(stored, items, 'en')).toBe(stored);
    expect(liveDraft(stored, items.slice(1), 'en')).toBeNull();
    expect(liveDraft(stored, items, 'hi')).toBeNull();
  });
  it('names the failure', () => {
    expect(draftNote('new_number')).toContain('discarded');
    expect(draftNote('timeout')).toContain('timeout');
  });
});
