import './replySuggestions.css';

export interface Rewrite { original: string; rewrite: string; accepted: boolean }

interface Props {
  value: Rewrite;
  current: string;
  onUse: (text: string) => void;
  onEdit: () => void;
  onDismiss: () => void;
}

export default function QuestionRewrite({ value, current, onUse, onEdit, onDismiss }: Props) {
  // A draft made from older wording no longer applies.
  if (!value.accepted && current !== value.original) return null;
  return (
    <div className="ai-drafts">
      <span className="ai-label">{value.accepted ? 'AI rewrite' : 'AI draft, not sent yet'}</span>
      {value.accepted ? (
        <div className="ai-actions">
          <div className="view-toggle" role="group" aria-label="Question wording">
            <button type="button" aria-pressed={current === value.original} onClick={() => onUse(value.original)}>Original</button>
            <button type="button" aria-pressed={current === value.rewrite} onClick={() => onUse(value.rewrite)}>AI rewrite</button>
          </div>
        </div>
      ) : (
        <>
          <blockquote>{value.rewrite}</blockquote>
          <div className="ai-actions">
            <button className="mini-action" type="button" onClick={() => onUse(value.rewrite)}>Accept</button>
            <button className="mini-action" type="button" onClick={() => { onUse(value.rewrite); onEdit(); }}>Edit</button>
            <button className="mini-action" type="button" onClick={onDismiss}>Dismiss</button>
          </div>
        </>
      )}
    </div>
  );
}
