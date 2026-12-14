import { describe, expect, it } from 'vitest';
import { hasOptions, optionsNote, withOptions } from './vagueOptions';

describe('vague options', () => {
  it('adds choices to the question and keeps the original wording', () => {
    const next = withOptions('Any examples?', 'modern', ['Plain layout', ' ', 'Bold colours'])!;
    expect(next).toBe('Any examples? By “modern”, do you mean: (1) Plain layout; (2) Bold colours; or something else?');
    expect(hasOptions(next, 'modern')).toBe(true);
    expect(withOptions(next, 'modern', ['Again'])).toBeNull();
  });
  it('refuses empty or over-long additions', () => {
    expect(withOptions('Q?', 'fast', [' '])).toBeNull();
    expect(withOptions('Q?', 'fast', ['x'.repeat(500)])).toBeNull();
  });
  it('reports error codes', () => {
    expect(optionsNote('http_429', 0)).toContain('try again shortly');
    expect(optionsNote('timeout', 0)).toContain('timeout');
    expect(optionsNote(null, 0)).toBe('');
  });
});
