import { Fragment, useEffect, useState } from 'react';
import CopyButton from './CopyButton';
import { decodeFragment, formatAnswers, type SharePayload } from '../lib/clientShare';
import './share.css';

const PRIORITY = ['', 'Low', 'Medium', 'High'];

// React escapes every string rendered here. Do not add dangerouslySetInnerHTML.
function Lines({ lines }: { lines: string[] }) {
  return (
    <>
      {lines.map((line, i) => (
        <Fragment key={i}>
          {line.startsWith('## ')
            ? <h3>{line.slice(3)}</h3>
            : <p>{line.replace(/^- \[x\] /, 'Done: ').replace(/^- \[ \] /, 'Open: ').replace(/^- /, '• ')}</p>}
        </Fragment>
      ))}
    </>
  );
}

function Content({ data }: { data: SharePayload }) {
  const [answers, setAnswers] = useState<string[]>([]);
  const set = (index: number, value: string) => setAnswers((current) => {
    const next = [...current];
    next[index] = value;
    return next;
  });
  const reply = formatAnswers(data.questions, answers);

  return (
    <>
      <h1>{data.title}</h1>
      {data.brief.length > 0 && <section className="card share-card"><h2>Project brief</h2><Lines lines={data.brief} /></section>}
      {data.checklist.length > 0 && <section className="card share-card"><h2>Deliverables checklist</h2><Lines lines={data.checklist} /></section>}
      {data.questions.length > 0 && (
        <>
          <h2>Questions for you</h2>
          <p className="share-hint">Suggested answers are only suggestions. Approve one or write your own.</p>
          {data.questions.map((question, i) => (
            <section className="card share-card" key={i}>
              <label htmlFor={`answer-${i}`}><strong>{i + 1}. {question.t}</strong></label>
              <p className="share-hint">{PRIORITY[question.p]} priority</p>
              {question.w && <p>Why it matters: {question.w}</p>}
              {question.s && <p>Suggested: {question.s}</p>}
              <textarea id={`answer-${i}`} rows={3} value={answers[i] || ''} onChange={(e) => set(i, e.target.value)} />
              {question.s && <button type="button" className="share-button" aria-label={`Approve suggestion for question ${i + 1}`} onClick={() => set(i, question.s)}>Approve suggestion</button>}
            </section>
          ))}
          <div className="share-actions">
            <CopyButton primary label="Copy my answers" text={reply} disabled={!reply} />
            <span className="share-hint">{reply ? 'Paste them into your reply.' : 'Answer at least one question first.'}</span>
          </div>
        </>
      )}
    </>
  );
}

export default function ClientSharePage() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    document.title = 'Shared project — BriefReady';
    const update = () => setHash(window.location.hash);
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  const data = decodeFragment(hash);

  return (
    <main className="share-page">
      <p className="share-box">This page is not stored. Anyone with the link can read it.</p>
      {data
        ? <Content key={hash} data={data} />
        : <section className="card share-card"><h1>This link is not valid</h1><p>It may be incomplete or changed. Ask the sender for a new link.</p></section>}
    </main>
  );
}
