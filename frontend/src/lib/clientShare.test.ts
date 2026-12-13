import LZString from 'lz-string';
import { describe, expect, it } from 'vitest';
import type { ClientQuestion, EvidenceItem } from '../types';
import { answersFromReply, buildShareText, decodeFragment, encodePayload, formatAnswers } from './clientShare';

const item = (over: Partial<EvidenceItem>): EvidenceItem => ({
  id: '1', key: null, label: 'Item', kind: 'feature', status: 'Confirmed', polarity: 'required',
  quote: null, start: null, end: null, source: 'Request', reason: 'secret reason', flags: [],
  questions: [], suggested_reading: null, group_id: null, condition: null, edited: false, team_note: null, ...over,
});

const items = [
  item({ label: 'User login', team_note: 'internal note' }),
  item({ label: 'Payment gateway', status: 'Unclear', polarity: 'excluded', flags: [{ type: 'negation', message: 'flag message' }] }),
  item({ label: 'Deadline', kind: 'missing', status: 'Missing' }),
  item({ label: 'Chat', flags: [{ type: 'fuzzy', message: 'check this' }] }),
  item({ label: 'Budget', kind: 'number', team_note: 'Demo answer: A fixed range' }),
];
const questions: ClientQuestion[] = [
  { key: 'deadline', text: 'What is the deadline?', why: 'Planning', suggested_default: 'In 4 weeks', priority: 3 },
];
const build = (mode: 'brief' | 'questions' | 'full') =>
  buildShareText(mode, { title: 'Your project', items }, questions, items);

describe('buildShareText', () => {
  it('states only settled items as fact', () => {
    const { payload } = build('brief');
    const facts = payload.brief.slice(0, payload.brief.indexOf('## To be confirmed'));
    expect(facts).toEqual(['## In scope', '- User login']);
  });

  it('shows unclear, missing, flagged and demo items as "To be confirmed"', () => {
    const { text } = build('full');
    for (const label of ['Payment gateway', 'Deadline', 'Chat', 'Budget']) expect(text).toContain(`${label}: To be confirmed`);
    expect(text).not.toContain('## Out of scope');
  });

  it('strips flags, notes, reasons and scores', () => {
    const all = JSON.stringify(build('full'));
    for (const secret of ['internal note', 'flag message', 'check this', 'secret reason', 'Demo answer', 'risk']) {
      expect(all).not.toContain(secret);
    }
  });

  it('numbers questions, labels the default "Suggested" and respects the mode', () => {
    expect(build('questions').text).toBe('Questions for you\n1. What is the deadline?\n   Suggested: In 4 weeks');
    expect(build('brief').payload.questions).toEqual([]);
    expect(build('questions').payload.brief).toEqual([]);
  });
});

describe('share link payload', () => {
  it('round-trips', () => {
    const payload = build('full').payload;
    expect(decodeFragment(`#d=${encodePayload(payload)}`)).toEqual(payload);
    expect(decodeFragment(`#d=${encodeURIComponent(encodePayload(payload))}`)).toEqual(payload);
  });

  it('rejects malformed fragments', () => {
    const pack = (value: unknown) => `#d=${LZString.compressToEncodedURIComponent(JSON.stringify(value))}`;
    const bad = ['', '#', '#d=', '#d=%E0%A4%A', '#d=not-a-payload', '#x=abc', `#d=${'a'.repeat(30000)}`,
      `#d=${LZString.compressToEncodedURIComponent('{broken')}`, pack(null), pack([]), pack({ v: 2 }),
      pack({ v: 1, title: 't', brief: [1], checklist: [], questions: [] }),
      pack({ v: 1, title: 't', brief: [], checklist: [], questions: [null] })];
    for (const hash of bad) expect(decodeFragment(hash)).toBeNull();
  });
});

describe('answers', () => {
  it('formats answered questions and strips question lines before parsing', () => {
    const qs = build('questions').payload.questions;
    const reply = formatAnswers([...qs, ...qs], ['', '15\nDecember']);
    expect(reply).toBe('Q2: What is the deadline?\nA2: 15 December');
    expect(answersFromReply(reply)).toBe('15 December');
    expect(answersFromReply('Budget is ₹40,000.')).toBe('Budget is ₹40,000.');
  });
});
