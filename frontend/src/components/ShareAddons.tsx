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
  const [history, setHistory] = useState(load);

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
