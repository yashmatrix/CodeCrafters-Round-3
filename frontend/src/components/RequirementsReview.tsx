import { useEffect, useState, type ReactNode } from 'react';
import { Check, ChevronRight, ListPlus, Plus, ShieldAlert, SquarePen, Trash, X } from 'lucide-react';
import type { EvidenceItem, Status } from '../types';
import Select from './Select';
import VagueOptions from './VagueOptions';
import type { VagueOptionsState } from '../lib/useVagueOptions';
import { statusIcon, statusTone } from './statusMeta';

export type NewRequirement = {
  label: string;
  status: Status;
  kind: 'feature' | 'deliverable' | 'decision';
  note: string;
};

type Filter = 'all' | Status;

interface Props {
  items: EvidenceItem[];
  noteDrafts: Record<string, string>;
  focus: { id: string; tick: number } | null;
  onNoteDraftChange: (id: string, value: string) => void;
  onSaveEdit: (item: EvidenceItem, label: string, status: Status) => boolean;
  onDelete: (item: EvidenceItem) => void;
  onAdd: (draft: NewRequirement) => boolean;
  onAcceptReading: (item: EvidenceItem) => void;
  onUseConflictValue: (item: EvidenceItem) => void;
  onConfirmWithNote: (item: EvidenceItem) => void;
  vagueOptions: VagueOptionsState;
  onEditQuestion: (key: string, text: string) => void;
}

const GROUPS: { status: Status; title: string }[] = [
  { status: 'Unclear', title: 'Unclear: wanted, but not defined' },
  { status: 'Missing', title: 'Missing: not mentioned by the client' },
  { status: 'Confirmed', title: 'Confirmed: clearly stated' },
];

function AddRequirementForm({ onAdd, onCancel }: { onAdd: Props['onAdd']; onCancel: () => void }) {
  const [label, setLabel] = useState('');
  const [status, setStatus] = useState<Status>('Unclear');
  const [kind, setKind] = useState<NewRequirement['kind']>('feature');
  const [note, setNote] = useState('');

  function submit() {
    if (onAdd({ label, status, kind, note })) onCancel();
  }

  return (
    <div className="req-add-form" role="group" aria-label="Add a requirement" onKeyDown={(event) => { if (event.key === 'Escape') onCancel(); }}>
      <label className="req-field req-field-wide">
        <span>Requirement</span>
        <input
          autoFocus
          value={label}
          maxLength={200}
          placeholder="e.g. Customers can pay by UPI"
          onChange={(event) => setLabel(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter') submit(); }}
        />
      </label>
      <div className="req-field">
        <span>Status</span>
        <Select
          label="Status"
          value={status}
          onChange={setStatus}
          options={[
            { value: 'Unclear', label: 'Unclear', tone: 'unclear' },
            { value: 'Missing', label: 'Missing', tone: 'missing' },
            { value: 'Confirmed', label: 'Confirmed', tone: 'confirmed' },
          ]}
        />
      </div>
      <div className="req-field">
        <span>Type</span>
        <Select
          label="Type"
          value={kind}
          onChange={setKind}
          options={[
            { value: 'feature', label: 'Feature', tone: 'plain' },
            { value: 'deliverable', label: 'Deliverable', tone: 'plain' },
            { value: 'decision', label: 'Decision', tone: 'plain' },
          ]}
        />
      </div>
      {status === 'Confirmed' && (
        <label className="req-field req-field-wide">
          <span>How did the client confirm this?</span>
          <input value={note} maxLength={300} placeholder="e.g. Confirmed on the call, 12 Dec" onChange={(event) => setNote(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') submit(); }} />
        </label>
      )}
      <div className="req-form-actions">
        <button type="button" className="primary-button req-small-primary" onClick={submit}><Plus size={15} strokeWidth={1.75} /> Add</button>
        <button type="button" className="mini-action" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

function RequirementRow({
  item, expanded, noteDraft, onToggle, onNoteDraftChange, onSaveEdit, onDelete, onAcceptReading, onUseConflictValue, onConfirmWithNote, vagueOptions, onEditQuestion,
}: {
  item: EvidenceItem;
  expanded: boolean;
  noteDraft: string;
  onToggle: () => void;
  onNoteDraftChange: (value: string) => void;
  onSaveEdit: Props['onSaveEdit'];
  onDelete: Props['onDelete'];
  onAcceptReading: Props['onAcceptReading'];
  onUseConflictValue: Props['onUseConflictValue'];
  onConfirmWithNote: Props['onConfirmWithNote'];
  vagueOptions: VagueOptionsState;
  onEditQuestion: Props['onEditQuestion'];
}) {
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [draftLabel, setDraftLabel] = useState(item.label);
  const [draftStatus, setDraftStatus] = useState<Status>(item.status);

  const open = item.status !== 'Confirmed';
  const openQuestions = open ? item.questions.length : 0;
  const needsReview = open && item.flags.length > 0;
  const detailsId = `details-${item.id}`;

  function startEdit() {
    setDraftLabel(item.label);
    setDraftStatus(item.status);
    setDeleting(false);
    setEditing(true);
  }

  function save() {
    if (onSaveEdit(item, draftLabel, draftStatus)) setEditing(false);
  }

  return (
    <article className={`req-row req-${statusTone(item.status)} ${expanded ? 'is-open' : ''} ${needsReview ? 'item-needs-review' : ''}`} id={`item-${item.id}`}>
      <div className="req-main">
        <span className="req-status-icon" aria-hidden="true">{statusIcon(item.status)}</span>

        {editing ? (
          <div className="req-edit" onKeyDown={(event) => { if (event.key === 'Escape') setEditing(false); }}>
            <label className="sr-only" htmlFor={`label-${item.id}`}>Requirement description</label>
            <input
              id={`label-${item.id}`}
              autoFocus
              className="req-edit-input"
              value={draftLabel}
              maxLength={200}
              onChange={(event) => setDraftLabel(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter') save(); }}
            />
            <Select
              id={`status-${item.id}`}
              className="req-edit-select"
              label={`Status for ${item.label}`}
              value={draftStatus}
              onChange={setDraftStatus}
              options={[
                { value: 'Confirmed', label: 'Confirmed', tone: 'confirmed', disabled: item.status !== 'Confirmed' && (item.flags.length > 0 || item.kind === 'vague' || item.kind === 'missing' || !item.quote), hint: 'Needs review or a client note first' },
                { value: 'Unclear', label: 'Unclear', tone: 'unclear' },
                { value: 'Missing', label: 'Missing', tone: 'missing', disabled: Boolean(item.quote), hint: 'Has a client quote' },
              ]}
            />
            <button type="button" className="req-icon-btn req-save" aria-label="Save changes" onClick={save}><Check size={17} strokeWidth={1.75} /></button>
            <button type="button" className="req-icon-btn" aria-label="Cancel editing" onClick={() => setEditing(false)}><X size={17} strokeWidth={1.75} /></button>
          </div>
        ) : (
          <>
            <div className="req-text">
              <div className="req-title-line">
                <h4>{item.label}</h4>
                {needsReview && <span className="review-badge"><ShieldAlert size={12} strokeWidth={2} /> Review</span>}
                {item.polarity === 'excluded' && <span className="neutral-badge">Excluded</span>}
                {item.edited && <span className="neutral-badge">Edited</span>}
              </div>
              <p className="req-reason">{item.reason}</p>
            </div>
            <div className="req-side">
              {openQuestions > 0 && <span className="req-pill">{openQuestions} open question{openQuestions === 1 ? '' : 's'}</span>}
              <div className="req-controls">
                <button type="button" className="req-icon-btn" aria-expanded={expanded} aria-controls={detailsId} aria-label={`${expanded ? 'Hide' : 'Show'} details for ${item.label}`} onClick={onToggle}>
                  <ChevronRight size={18} strokeWidth={1.75} className={expanded ? 'req-chevron is-open' : 'req-chevron'} />
                </button>
                <button type="button" className="req-icon-btn" aria-label={`Edit ${item.label}`} onClick={startEdit}><SquarePen size={17} strokeWidth={1.75} /></button>
                <button type="button" className="req-icon-btn req-trash" aria-label={`Delete ${item.label}`} onClick={() => setDeleting(true)}><Trash size={17} strokeWidth={1.75} /></button>
              </div>
            </div>
          </>
        )}
      </div>

      {deleting && (
        <div className="req-delete-confirm" role="alertdialog" aria-label={`Delete ${item.label}?`}>
          <span>Delete this requirement? Its questions are removed too.</span>
          <button type="button" className="mini-action req-danger" onClick={() => onDelete(item)}><Trash size={13} strokeWidth={1.75} /> Delete</button>
          <button type="button" className="mini-action" onClick={() => setDeleting(false)}>Cancel</button>
        </div>
      )}

      {expanded && !editing && (
        <div className="req-details" id={detailsId}>
          <div className="req-block">
            <span className="field-note">{item.quote ? (item.source === 'Request' ? 'In the client’s words' : `From ${item.source.toLowerCase()}`) : 'No client quote'}</span>
            <div className="item-evidence">
              {item.quote
                ? <>“{item.quote}”</>
                : item.source === 'Checklist' ? 'Added by the project-type checklist.' : `${item.source}.`}
            </div>
          </div>
          {item.team_note && <p className="team-note"><strong>Team note:</strong> {item.team_note}</p>}
          {item.flags.map((flag, index) => <div className="flag-message" key={`${item.id}-flag-${index}`}><ShieldAlert size={14} strokeWidth={1.75} /> <span>{flag.message}</span></div>)}
          {item.condition && <p className="condition-line">Condition captured: “{item.condition}”</p>}
          {openQuestions > 0 && (
            <ul className="req-questions" aria-label="Open questions">
              {item.questions.map((question) => (
                <li key={question.key}><strong>{question.text}</strong><span>Suggested default (not a fact): {question.suggested_default}</span></li>
              ))}
            </ul>
          )}
          {open && item.kind === 'vague' && <VagueOptions item={item} ai={vagueOptions} onAddToQuestion={onEditQuestion} />}
          {open && (
            <div className="item-actions">
              {item.suggested_reading && <button className="mini-action primary-mini" type="button" onClick={() => onAcceptReading(item)}>Accept reading: {item.suggested_reading}</button>}
              {item.group_id && <button className="mini-action" type="button" onClick={() => onUseConflictValue(item)}>Use this value</button>}
              <div className="note-confirm-row">
                <input
                  aria-label={`Client confirmation note for ${item.label}`}
                  placeholder="Note: client confirmed…"
                  value={noteDraft}
                  onChange={(event) => onNoteDraftChange(event.target.value)}
                />
                <button className="mini-action" type="button" onClick={() => onConfirmWithNote(item)}>Client confirmed</button>
              </div>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

export default function RequirementsReview({
  items, noteDrafts, focus, onNoteDraftChange, onSaveEdit, onDelete, onAdd, onAcceptReading, onUseConflictValue, onConfirmWithNote, vagueOptions, onEditQuestion,
}: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [adding, setAdding] = useState(false);

  const counts: Record<Status, number> = {
    Unclear: items.filter((item) => item.status === 'Unclear').length,
    Missing: items.filter((item) => item.status === 'Missing').length,
    Confirmed: items.filter((item) => item.status === 'Confirmed').length,
  };

  // Jump from a highlighted quote: reveal the item, open its details, then scroll to it.
  useEffect(() => {
    if (!focus) return;
    setFilter('all');
    setExpanded((current) => new Set(current).add(focus.id));
    const timer = window.setTimeout(() => document.getElementById(`item-${focus.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
    return () => window.clearTimeout(timer);
  }, [focus]);

  function toggle(id: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  const chips: { id: Filter; label: string; count: number; icon?: ReactNode }[] = [
    { id: 'all', label: 'All', count: items.length },
    { id: 'Unclear', label: 'Unclear', count: counts.Unclear, icon: <span className="chip-unclear">{statusIcon('Unclear', 16)}</span> },
    { id: 'Missing', label: 'Missing', count: counts.Missing, icon: <span className="chip-missing">{statusIcon('Missing', 16)}</span> },
    { id: 'Confirmed', label: 'Confirmed', count: counts.Confirmed, icon: <span className="chip-confirmed">{statusIcon('Confirmed', 16)}</span> },
  ];
  const visibleGroups = GROUPS.filter((group) => (filter === 'all' || filter === group.status) && counts[group.status] > 0);

  return (
    <>
      <div className="req-toolbar" role="group" aria-label="Filter requirements by status">
        {chips.map((chip) => (
          <button key={chip.id} type="button" className="req-chip" aria-pressed={filter === chip.id} onClick={() => setFilter(chip.id)}>
            {chip.icon}{chip.label} <span className="n">{chip.count}</span>
          </button>
        ))}
        <button type="button" className="req-add" aria-expanded={adding} onClick={() => setAdding((value) => !value)}><ListPlus size={16} strokeWidth={1.75} /> Add requirement</button>
      </div>

      {adding && <AddRequirementForm onAdd={onAdd} onCancel={() => setAdding(false)} />}

      {visibleGroups.length ? visibleGroups.map((group) => (
        <section className="req-group" key={group.status} aria-label={group.title}>
          <h4 className={`req-group-title req-group-${group.status.toLowerCase()}`}>
            {statusIcon(group.status, 16)} {group.title} <span className="count">({counts[group.status]})</span>
          </h4>
          <div className="req-list">
            {items.filter((item) => item.status === group.status).map((item) => (
              <RequirementRow
                key={item.id}
                item={item}
                expanded={expanded.has(item.id)}
                noteDraft={noteDrafts[item.id] || ''}
                onToggle={() => toggle(item.id)}
                onNoteDraftChange={(value) => onNoteDraftChange(item.id, value)}
                onSaveEdit={onSaveEdit}
                onDelete={onDelete}
                onAcceptReading={onAcceptReading}
                onUseConflictValue={onUseConflictValue}
                onConfirmWithNote={onConfirmWithNote}
                vagueOptions={vagueOptions}
                onEditQuestion={onEditQuestion}
              />
            ))}
          </div>
        </section>
      )) : <p className="empty-note">{items.length ? 'No requirements with this status.' : 'Nothing detected. Try a little more detail, or add a requirement.'}</p>}
    </>
  );
}
