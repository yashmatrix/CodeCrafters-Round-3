import { useState } from 'react';

interface Props {
  brief: string;
  checklist: string;
  questions: string;
  request: string;
  onRestore: (text: string) => void;
}

interface Saved { at: string; request: string }

const KEY = 'briefcheck-history';

function load(): Saved[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
}

export default function ShareAddons({ brief, checklist, questions, request, onRestore }: Props) {
  const [template, setTemplate] = useState('questions');
  const [friendly, setFriendly] = useState(true);
  const [draft, setDraft] = useState<string | null>(null);
  const [history, setHistory] = useState(load);

  const templates: Record<string, [string, string, string]> = {
    questions: ['Questions about your request', 'Could you help us answer these before we start?', questions],
    brief: ['Project brief for your review', 'Here is our understanding of the project. Please correct anything that is wrong.', brief],
    checklist: ['Deliverables checklist', 'Please check that this list matches what you expect.', checklist],
    signoff: ['Sign-off request', 'If this brief is correct, please reply "Approved".', brief],
    followup: ['Following up', 'We are still waiting on the answers below.', questions],
  };
  const [subject, intro, content] = templates[template];
  const body = draft ?? `${friendly ? 'Hi there,' : 'Dear client,'}\n\n${intro}\n\n${content}\n\n${friendly ? 'Thanks!' : 'Kind regards,'}`;
  const full = [brief, checklist, questions].join('\n\n');

  function save(name: string, data: string, type: string) {
    const url = URL.createObjectURL(new Blob([data], { type }));
    const link = Object.assign(document.createElement('a'), { href: url, download: name });
    link.click();
    URL.revokeObjectURL(url);
  }

  const escaped = full.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const page = `<meta charset="utf-8"><pre style="white-space:pre-wrap;font-family:sans-serif">${escaped}</pre>`;

  function printPdf() {
    const win = window.open('', '_blank');
    if (!win) return;
    win.document.write(page);
    win.document.close();
    win.print();
  }

  function keep(next: Saved[]) {
    setHistory(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage full or blocked */ }
  }

  return (
    <div className="share-list">
      <div className="share-row">
        <strong>Email to client</strong>
        <select aria-label="Template" value={template} onChange={(e) => { setTemplate(e.target.value); setDraft(null); }}>
          {Object.entries(templates).map(([id, t]) => <option key={id} value={id}>{t[0]}</option>)}
        </select>
        <button className="mini-action" type="button" onClick={() => { setFriendly(!friendly); setDraft(null); }}>
          Tone: {friendly ? 'friendly' : 'formal'}
        </button>
      </div>
      <textarea aria-label="Email draft" rows={10} value={body} onChange={(e) => setDraft(e.target.value)} />
      <div className="share-row">
        <button className="mini-action" type="button" onClick={() => void navigator.clipboard.writeText(body)}>Copy email</button>
        <a className="mini-action" target="_blank" rel="noreferrer"
          href={`https://mail.google.com/mail/?view=cm&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}>
          Open in Gmail
        </a>
      </div>
      <div className="share-row">
        <strong>Full pack</strong>
        <button className="mini-action" type="button" onClick={() => save('brief-pack.txt', full, 'text/plain')}>Text</button>
        <button className="mini-action" type="button" onClick={() => save('brief-pack.doc', page, 'application/msword')}>Word</button>
        <button className="mini-action" type="button" onClick={printPdf}>Print / PDF</button>
        <button className="mini-action" type="button" onClick={() => keep([{ at: new Date().toLocaleString(), request }, ...history].slice(0, 10))}>Save to history</button>
      </div>
      {history.map((item, i) => (
        <div className="share-row" key={i}>
          <span>{item.at}: {item.request.slice(0, 50)}</span>
          <button className="mini-action" type="button" onClick={() => onRestore(item.request)}>Restore request</button>
          <button className="mini-action" type="button" onClick={() => keep(history.filter((_, n) => n !== i))}>Delete</button>
        </div>
      ))}
    </div>
  );
}
