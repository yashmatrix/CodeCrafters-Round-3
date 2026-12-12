import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

export type Channel = 'email' | 'whatsapp';

interface Props {
  channel: Channel;
  brief: string;
  checklist: string;
  questions: string;
  onCopy: (text: string) => Promise<void>;
  onClose: () => void;
}

/** Strip markdown syntax so the client only ever receives plain text. */
function toPlainText(value: string) {
  return value
    .replace(/^# Questions for the client\n/, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^- \[x\] /gm, '- (done) ')
    .replace(/^- \[ \] /gm, '- (pending) ')
    .replace(/_\(((?:client|client reply): .*?)\)_/g, '($1)')
    .replace(/^_(.*)_$/gm, '$1');
}

export default function MessageDialog({ channel, brief, checklist, questions, onCopy, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [template, setTemplate] = useState('questions');
  const [friendly, setFriendly] = useState(true);
  const [draft, setDraft] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);

  const templates: Record<string, [string, string, string]> = {
    questions: ['Questions about your request', 'Could you help us answer these before we start?', questions],
    brief: ['Project brief for your review', 'Here is our understanding of the project. Please correct anything that is wrong.', brief],
    checklist: ['Deliverables checklist', 'Please check that this list matches what you expect.', checklist],
    signoff: ['Sign-off request', 'If this brief is correct, please reply "Approved".', brief],
    followup: ['Following up', 'We are still waiting on the answers below.', questions],
  };
  const [subject, intro, content] = templates[template];
  const body = draft ?? `${friendly ? 'Hi there,' : 'Dear client,'}\n\n${intro}\n\n${toPlainText(content)}\n\n${friendly ? 'Thanks!' : 'Kind regards,'}`;
  const isEmail = channel === 'email';
  const href = isEmail
    ? `https://mail.google.com/mail/?view=cm&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    : `https://wa.me/?text=${encodeURIComponent(body)}`;

  async function copy() {
    await onCopy(body);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  }

  return (
    <dialog ref={ref} className="message-dialog" aria-labelledby="message-title" onClose={onClose}>
      <div className="dialog-heading">
        <h3 id="message-title">{isEmail ? 'Draft email' : 'Draft WhatsApp message'}</h3>
        <button className="icon-button" type="button" aria-label="Close" onClick={() => ref.current?.close()}><X size={14} strokeWidth={1.5} /></button>
      </div>
      <div className="dialog-controls">
        <select aria-label="Template" value={template} onChange={(event) => { setTemplate(event.target.value); setDraft(null); }}>
          {Object.entries(templates).map(([id, entry]) => <option key={id} value={id}>{entry[0]}</option>)}
        </select>
        <button className="mini-action" type="button" onClick={() => { setFriendly(!friendly); setDraft(null); }}>
          Tone: {friendly ? 'friendly' : 'formal'}
        </button>
      </div>
      <div className="text-block">
        <div className="text-block-bar">
          <span>text</span>
          <button className="mini-action" type="button" onClick={() => void copy()}>{copied ? 'Copied' : 'Copy'}</button>
        </div>
        <textarea aria-label="Message draft" rows={12} value={body} onChange={(event) => setDraft(event.target.value)} />
      </div>
      <div className="dialog-actions">
        <a className="primary-button" target="_blank" rel="noreferrer" href={href}>{isEmail ? 'Open in Gmail' : 'Open in WhatsApp'}</a>
      </div>
    </dialog>
  );
}
