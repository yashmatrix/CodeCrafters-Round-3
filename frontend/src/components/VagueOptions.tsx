import { useState } from 'react';
import type { EvidenceItem } from '../types';
import type { VagueOptionsState } from '../lib/useVagueOptions';
import { hasOptions, withOptions } from '../lib/vagueOptions';
import './replySuggestions.css';

interface Props {
  item: EvidenceItem;
  ai: VagueOptionsState;
  onAddToQuestion: (key: string, text: string) => void;
}

export default function VagueOptions({ item, ai, onAddToQuestion }: Props) {
  const [edited, setEdited] = useState<string[] | null>(null);
  const [problem, setProblem] = useState('');
  const question = item.questions[0];
  const term = item.quote;
  if (!question || !term) return null;

  const draft = ai.draftFor(item);
  const added = hasOptions(question.text, term);
  const options = added ? [] : draft?.options ?? [];

  function add(lines: string[]) {
    const next = withOptions(question.text, term as string, lines);
    if (!next) {
      setProblem('Not added. Keep at least one option and the question under 500 characters.');
      return;
    }
    setProblem('');
    setEdited(null);
    onAddToQuestion(question.key, next);
  }

  return (
    <div className="ai-drafts">
      {!added && !options.length && (
        <button type="button" className="mini-action" disabled={draft?.loading} onClick={() => { setEdited(null); setProblem(''); void ai.suggest(item); }}>
          {draft?.loading ? 'Asking…' : `Suggest meanings for “${term}”`}
        </button>
      )}
      <p className="engine-notice" aria-live="polite">
        {added ? 'Options added to the client question. This stays Unclear until the client chooses.' : problem || draft?.note}
      </p>
      {options.length > 0 && (
        <>
          <span className="ai-label">AI draft. Choices for the client, not facts.</span>
          {edited ? (
            <div className="ai-edit">
              {edited.map((option, index) => (
                <label key={index}>
                  Option {index + 1}
                  <input value={option} maxLength={120} onChange={(event) => setEdited(edited.map((line, i) => i === index ? event.target.value : line))} />
                </label>
              ))}
              <button type="button" className="mini-action" onClick={() => add(edited)}>Add to question</button>
              <button type="button" className="mini-action" onClick={() => { setEdited(null); setProblem(''); }}>Cancel</button>
            </div>
          ) : (
            <>
              <ul>{options.map((option) => <li key={option}>{option}</li>)}</ul>
              <div className="ai-actions">
                <button type="button" className="mini-action" onClick={() => add(options)}>Accept</button>
                <button type="button" className="mini-action" onClick={() => setEdited(options)}>Edit</button>
                <button type="button" className="mini-action" onClick={() => { setProblem(''); ai.dismiss(item); }}>Dismiss</button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
