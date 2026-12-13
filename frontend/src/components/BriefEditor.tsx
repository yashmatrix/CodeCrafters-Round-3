import { useEffect, useRef, type ReactNode } from 'react';
import { ListPlus, Quote, SquareCheckBig, Square, StickyNote, X } from 'lucide-react';

export type OutputView = 'form' | 'source';
type Kind = 'blank' | 'h1' | 'h2' | 'sub' | 'bullet' | 'check' | 'text';

interface Props {
  kind: 'brief' | 'checklist';
  value: string;
  view: OutputView;
  onChange: (value: string) => void;
}

function classify(raw: string): Kind {
  if (!raw.trim()) return 'blank';
  if (raw.startsWith('## ')) return 'h2';
  if (raw.startsWith('# ')) return 'h1';
  if (/^- \[[ x]\] /.test(raw)) return 'check';
  if (raw.startsWith('- ')) return 'bullet';
  if (raw.length >= 2 && raw.startsWith('_') && raw.endsWith('_')) return 'sub';
  return 'text';
}

/** A generated bullet reads "label _(client: “quote”)_ (our note: …)". Only the label is edited as text. */
function splitBullet(body: string) {
  const match = /^([\s\S]*?)(?: _\(([\s\S]*?)\)_)?(?: \(our note: ([\s\S]*)\))?$/.exec(body);
  return { label: match?.[1] ?? body, evidence: match?.[2] ?? '', note: match?.[3] ?? '' };
}
const joinBullet = (part: { label: string; evidence: string; note: string }) =>
  `- ${part.label}${part.evidence ? ` _(${part.evidence})_` : ''}${part.note ? ` (our note: ${part.note})` : ''}`;

function splitCheck(raw: string) {
  const body = raw.slice(6);
  const match = /^([\s\S]*?)(?: \((excluded|to be confirmed)\))?$/.exec(body);
  return { checked: raw[3] === 'x', label: match?.[1] ?? body, tag: match?.[2] ?? '' };
}
const joinCheck = (part: { checked: boolean; label: string; tag: string }) =>
  `- [${part.checked ? 'x' : ' '}] ${part.label}${part.tag ? ` (${part.tag})` : ''}`;

export function BriefPreview({ value }: { value: string }) {
  const lines = value.split('\n');
  const nodes: ReactNode[] = [];
  let list: ReactNode[] = [];
  let listKind: 'bullet' | 'check' | null = null;
  const flush = (key: number) => {
    if (list.length) nodes.push(<ul key={`list-${key}`} className={listKind === 'check' ? 'md-checks' : 'md-list'}>{list}</ul>);
    list = [];
    listKind = null;
  };

  lines.forEach((raw, index) => {
    const kind = classify(raw);
    if (kind !== 'bullet' && kind !== 'check') flush(index);
    if (kind === 'blank') return;
    if (kind === 'h1') nodes.push(<h4 key={index} className="md-h1">{raw.slice(2)}</h4>);
    else if (kind === 'h2') nodes.push(<h5 key={index} className="md-h2">{raw.slice(3)}</h5>);
    else if (kind === 'sub') nodes.push(<p key={index} className="md-sub">{raw.slice(1, -1)}</p>);
    else if (kind === 'text') nodes.push(<p key={index} className="md-text">{raw}</p>);
    else if (kind === 'bullet') {
      if (listKind === 'check') flush(index);
      listKind = 'bullet';
      const part = splitBullet(raw.slice(2));
      list.push(
        <li key={index}>
          <span>{part.label || <em className="md-empty">Empty line</em>}</span>
          {part.evidence && <span className="md-meta"><Quote size={11} strokeWidth={1.75} /> {part.evidence}</span>}
          {part.note && <span className="md-meta"><StickyNote size={11} strokeWidth={1.75} /> Our note: {part.note}</span>}
        </li>,
      );
    } else {
      if (listKind === 'bullet') flush(index);
      listKind = 'check';
      const part = splitCheck(raw);
      list.push(
        <li key={index} className={part.checked ? 'is-checked' : ''}>
          {part.checked ? <SquareCheckBig size={16} strokeWidth={1.75} className="md-box" /> : <Square size={16} strokeWidth={1.75} className="md-box" />}
          <span>{part.label || <em className="md-empty">Empty line</em>}</span>
          {part.tag && <span className={`md-tag md-tag-${part.tag === 'excluded' ? 'excluded' : 'tbc'}`}>{part.tag}</span>}
        </li>,
      );
    }
  });
  flush(lines.length);
  return <div className="md-preview">{nodes}</div>;
}

export default function BriefEditor({ kind, value, view, onChange }: Props) {
  const root = useRef<HTMLDivElement | null>(null);
  const pendingFocus = useRef<number | null>(null);
  const lines = value.split('\n');

  useEffect(() => {
    if (pendingFocus.current === null) return;
    root.current?.querySelector<HTMLInputElement>(`[data-line="${pendingFocus.current}"]`)?.focus();
    pendingFocus.current = null;
  }, [value]);

  const commit = (next: string[]) => onChange(next.join('\n'));
  const setLine = (index: number, raw: string) => commit(lines.map((line, at) => (at === index ? raw : line)));
  const removeLine = (index: number) => commit(lines.filter((_, at) => at !== index));
  const addLine = (at: number, checklist: boolean) => {
    pendingFocus.current = at;
    commit([...lines.slice(0, at), checklist ? '- [ ] ' : '- ', ...lines.slice(at)]);
  };

  if (view === 'source') {
    return (
      <>
        <label className="sr-only" htmlFor={`${kind}-source`}>{kind === 'brief' ? 'Project brief markdown source' : 'Deliverables checklist markdown source'}</label>
        <textarea id={`${kind}-source`} className="markdown-editor" spellCheck={false} value={value} onChange={(event) => onChange(event.target.value)} />
      </>
    );
  }

  const rows: ReactNode[] = [];
  let group: { heading: Kind; hasItems: boolean; last: number; checks: boolean } | null = null;
  const closeGroup = () => {
    if (!group || (group.heading !== 'h2' && !group.hasItems)) return;
    const at = group.last + 1;
    const checks = group.checks;
    rows.push(
      <button key={`add-${at}`} type="button" className="be-add" onClick={() => addLine(at, checks)}>
        <ListPlus size={14} strokeWidth={1.75} /> Add line
      </button>,
    );
  };

  lines.forEach((raw, index) => {
    const type = classify(raw);
    if (type === 'blank') return;
    if (type === 'h1' || type === 'h2') {
      closeGroup();
      group = { heading: type, hasItems: false, last: index, checks: false };
    } else if (group) {
      group.last = index;
      if (type === 'bullet' || type === 'check') {
        group.hasItems = true;
        if (type === 'check') group.checks = true;
      }
    }

    if (type === 'h1') {
      rows.push(<input key={index} data-line={index} className="be-input be-title" aria-label="Document title" value={raw.slice(2)} onChange={(event) => setLine(index, `# ${event.target.value}`)} />);
    } else if (type === 'h2') {
      rows.push(
        <div key={index} className="be-section">
          <span className="eyebrow">SECTION</span>
          <input data-line={index} className="be-input be-heading" aria-label="Section heading" value={raw.slice(3)} onChange={(event) => setLine(index, `## ${event.target.value}`)} />
        </div>,
      );
    } else if (type === 'sub') {
      rows.push(<input key={index} data-line={index} className="be-input be-sub" aria-label="Introduction line" value={raw.slice(1, -1)} onChange={(event) => setLine(index, `_${event.target.value}_`)} />);
    } else if (type === 'text') {
      rows.push(<input key={index} data-line={index} className="be-input" aria-label={`Line ${index + 1}`} value={raw} onChange={(event) => setLine(index, event.target.value)} />);
    } else if (type === 'bullet') {
      const part = splitBullet(raw.slice(2));
      rows.push(
        <div key={index} className="be-line">
          <span className="be-marker" aria-hidden="true" />
          <div className="be-field">
            <input data-line={index} className="be-input" aria-label={`Line ${index + 1}`} placeholder="Write a line" value={part.label} onChange={(event) => setLine(index, joinBullet({ ...part, label: event.target.value }))} />
            {(part.evidence || part.note) && (
              <div className="be-chips">
                {part.evidence && (
                  <span className="be-chip"><Quote size={11} strokeWidth={1.75} /><span>{part.evidence}</span>
                    <button type="button" aria-label="Remove quoted evidence from this line" onClick={() => setLine(index, joinBullet({ ...part, evidence: '' }))}><X size={11} strokeWidth={2} /></button>
                  </span>
                )}
                {part.note && (
                  <span className="be-chip"><StickyNote size={11} strokeWidth={1.75} /><span>Our note: {part.note}</span>
                    <button type="button" aria-label="Remove note from this line" onClick={() => setLine(index, joinBullet({ ...part, note: '' }))}><X size={11} strokeWidth={2} /></button>
                  </span>
                )}
              </div>
            )}
          </div>
          <button type="button" className="req-icon-btn" aria-label={`Remove line ${index + 1}`} onClick={() => removeLine(index)}><X size={15} strokeWidth={1.75} /></button>
        </div>,
      );
    } else {
      const part = splitCheck(raw);
      rows.push(
        <div key={index} className="be-line">
          <button type="button" role="checkbox" aria-checked={part.checked} aria-label={`Mark line ${index + 1} as done`} className={`be-check ${part.checked ? 'is-checked' : ''}`} onClick={() => setLine(index, joinCheck({ ...part, checked: !part.checked }))}>
            {part.checked ? <SquareCheckBig size={18} strokeWidth={1.75} /> : <Square size={18} strokeWidth={1.75} />}
          </button>
          <div className="be-field">
            <input data-line={index} className="be-input" aria-label={`Line ${index + 1}`} placeholder="Write a line" value={part.label} onChange={(event) => setLine(index, joinCheck({ ...part, label: event.target.value }))} />
          </div>
          {part.tag && <span className={`md-tag md-tag-${part.tag === 'excluded' ? 'excluded' : 'tbc'}`}>{part.tag}</span>}
          <button type="button" className="req-icon-btn" aria-label={`Remove line ${index + 1}`} onClick={() => removeLine(index)}><X size={15} strokeWidth={1.75} /></button>
        </div>,
      );
    }
  });
  closeGroup();

  return (
    <div className="be-split" ref={root}>
      <section className="be-pane" aria-label="Edit lines">
        <span className="eyebrow">EDIT EACH LINE</span>
        <div className="be-form">{rows}</div>
      </section>
      <section className="be-pane be-pane-preview" aria-label="Preview">
        <span className="eyebrow">PREVIEW</span>
        <BriefPreview value={value} />
      </section>
    </div>
  );
}
