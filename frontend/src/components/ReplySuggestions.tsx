import { useState } from 'react';
import type { Polarity, ReplySuggestion } from '../types';
import './replySuggestions.css';

interface Props {
  note: string;
  drafts: ReplySuggestion[];
  onAccept: (draft: ReplySuggestion) => void;
  onRecord: (draft: ReplySuggestion, answer: string, polarity: Polarity) => void;
  onDismiss: (draft: ReplySuggestion) => void;
}

export default function ReplySuggestions({ note, drafts, onAccept, onRecord, onDismiss }: Props) {
  const [editing, setEditing] = useState<{ id: string; answer: string; excluded: boolean } | null>(null);
  return (
    <div className="ai-drafts" aria-live="polite">
      {note && <p className="muted">{note}</p>}
      {drafts.length > 0 && (
        <ul>
          {drafts.map((draft) => {
            const open = editing?.id === draft.question_id ? editing : null;
            return (
              <li key={draft.question_id}>
                <span className="ai-label">AI draft, not verified</span>
                <p>{draft.question}</p>
                <blockquote>“{draft.quote}”</blockquote>
                {draft.warnings.map((warning) => <p className="muted" key={warning}>{warning}</p>)}
                {open ? (
                  <div className="ai-edit">
                    <label>Answer to record<input autoFocus value={open.answer} onChange={(event) => setEditing({ ...open, answer: event.target.value })} /></label>
                    <label className="ai-check"><input type="checkbox" checked={open.excluded} onChange={(event) => setEditing({ ...open, excluded: event.target.checked })} />The client does not want this</label>
                    <button className="mini-action" type="button" disabled={!open.answer.trim()} onClick={() => { onRecord(draft, open.answer, open.excluded ? 'excluded' : 'required'); setEditing(null); }}>Record answer</button>
                    <button className="mini-action" type="button" onClick={() => setEditing(null)}>Cancel</button>
                  </div>
                ) : (
                  <div className="ai-actions">
                    {!draft.warnings.length && <button className="mini-action" type="button" onClick={() => onAccept(draft)}>Accept</button>}
                    <button className="mini-action" type="button" onClick={() => setEditing({ id: draft.question_id, answer: draft.quote, excluded: draft.polarity === 'excluded' })}>Edit</button>
                    <button className="mini-action" type="button" onClick={() => onDismiss(draft)}>Dismiss</button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
