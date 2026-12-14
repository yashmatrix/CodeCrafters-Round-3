import { useState } from 'react';
import type { EvidenceItem } from '../types';
import { draftProposal } from '../lib/api';
import { draftKey, draftNote, toLines, type StoredDraft } from '../lib/aiDraft';
import type { Lang } from '../lib/proposalDoc';
import './replySuggestions.css';

interface Props {
  items: EvidenceItem[];
  lang: Lang;
  value: StoredDraft | null;
  stale: boolean;
  onChange: (next: StoredDraft | null) => void;
}

export default function ProposalAiDraft({ items, lang, value, stale, onChange }: Props) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [edit, setEdit] = useState<{ summary: string; assumptions: string; exclusions: string } | null>(null);

  async function generate() {
    setBusy(true);
    setNote('');
    setEdit(null);
    const key = draftKey(items, lang);
    try {
      const response = await draftProposal(items, lang);
      setNote(draftNote(response.error));
      if (response.draft) onChange({ key, accepted: false, draft: response.draft });
    } catch (caught) {
      setNote(caught instanceof Error ? caught.message : 'Could not draft the text.');
    } finally {
      setBusy(false);
    }
  }

  const save = () => {
    if (!value || !edit || !edit.summary.trim()) return;
    onChange({ ...value, draft: { summary: edit.summary.trim().replace(/\s+/g, ' '), assumptions: toLines(edit.assumptions), exclusions: toLines(edit.exclusions) } });
    setEdit(null);
  };

  return (
    <div className="p-card ai-drafts">
      <h3>Client wording</h3>
      <p className="muted">Drafts a scope summary, assumptions and exclusions from confirmed items.</p>
      <button type="button" disabled={busy || !items.length} onClick={() => void generate()}>{busy ? 'Drafting…' : 'Draft with AI'}</button>
      <p role="status">{busy ? 'Drafting…' : note || (stale ? 'Confirmed items or language changed, so the earlier draft was set aside.' : !items.length ? 'Confirm at least one item first.' : '')}</p>
      {value && (
        <>
          <span className="ai-label">{value.accepted ? 'AI-written, added to the proposal below' : 'AI-written draft, not in the proposal yet'}</span>
          {edit ? (
            <>
              <label>Scope summary<textarea rows={4} value={edit.summary} onChange={(e) => setEdit({ ...edit, summary: e.target.value })} /></label>
              <label>Assumptions, one per line<textarea rows={4} value={edit.assumptions} onChange={(e) => setEdit({ ...edit, assumptions: e.target.value })} /></label>
              <label>Exclusions, one per line<textarea rows={3} value={edit.exclusions} onChange={(e) => setEdit({ ...edit, exclusions: e.target.value })} /></label>
              <button type="button" disabled={!edit.summary.trim()} onClick={save}>Save changes</button>
              <button type="button" onClick={() => setEdit(null)}>Cancel</button>
            </>
          ) : (
            <>
              <p>{value.draft.summary}</p>
              {([['Assumptions', value.draft.assumptions], ['Exclusions', value.draft.exclusions]] as const).map(([title, lines]) => lines.length > 0 && (
                <div key={title}><p><strong>{title}</strong></p><ul className="p-list">{lines.map((line, index) => <li key={index}>{line}</li>)}</ul></div>
              ))}
              {!value.accepted && <button type="button" onClick={() => onChange({ ...value, accepted: true })}>Accept</button>}
              <button type="button" onClick={() => setEdit({ summary: value.draft.summary, assumptions: value.draft.assumptions.join('\n'), exclusions: value.draft.exclusions.join('\n') })}>Edit</button>
              <button type="button" onClick={() => onChange(null)}>{value.accepted ? 'Remove from proposal' : 'Dismiss'}</button>
            </>
          )}
        </>
      )}
    </div>
  );
}
