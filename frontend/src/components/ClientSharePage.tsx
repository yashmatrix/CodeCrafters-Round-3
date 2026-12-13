import { useEffect, useState } from 'react';
import { Check, FileText, ListChecks, Lock, MessageCircleQuestion } from 'lucide-react';
import CopyButton from './CopyButton';
import { BriefPreview } from './BriefEditor';
import { decodeFragment, formatAnswers, type SharePayload } from '../lib/clientShare';
import './share.css';

const PRIORITY = ['', 'Low', 'Medium', 'High'];

// React escapes every string rendered here. Do not add dangerouslySetInnerHTML.
function Content({ data }: { data: SharePayload }) {
  const [answers, setAnswers] = useState<string[]>([]);
  const set = (index: number, value: string) => setAnswers((current) => {
    const next = [...current];
    next[index] = value;
    return next;
  });
  const reply = formatAnswers(data.questions, answers);
  const answered = data.questions.filter((_, i) => (answers[i] || '').trim()).length;

  return (
    <>
      <header className="cp-hero">
        <span className="eyebrow">SHARED WITH YOU</span>
        <h1>{data.title}</h1>
        <p className="cp-privacy"><Lock size={13} strokeWidth={1.75} aria-hidden="true" /> This page is not stored. Anyone with the link can read it.</p>
      </header>

      {data.brief.length > 0 && (
        <section className="card share-card">
          <h2 className="cp-title"><FileText size={18} strokeWidth={1.75} aria-hidden="true" /> Project brief</h2>
          <BriefPreview value={data.brief.join('\n')} />
        </section>
      )}

      {data.checklist.length > 0 && (
        <section className="card share-card">
          <h2 className="cp-title"><ListChecks size={18} strokeWidth={1.75} aria-hidden="true" /> Deliverables checklist</h2>
          <BriefPreview value={data.checklist.join('\n')} />
        </section>
      )}

      {data.questions.length > 0 && (
        <>
          <div className="cp-questions-head">
            <h2 className="cp-title"><MessageCircleQuestion size={18} strokeWidth={1.75} aria-hidden="true" /> Questions for you</h2>
            <p className="share-hint">Suggested answers are only suggestions. Approve one or write your own.</p>
          </div>
          {data.questions.map((question, i) => {
            const approved = !!question.s && (answers[i] || '') === question.s;
            return (
              <section className="card share-card cp-question" key={i}>
                <div className="cp-question-top">
                  <span className="sc-number" aria-hidden="true">{i + 1}</span>
                  <label htmlFor={`answer-${i}`} className="cp-question-text">{question.t}</label>
                  <span className={`cp-priority cp-priority-${question.p}`}>{PRIORITY[question.p]} priority</span>
                </div>
                {question.w && <p className="cp-why"><span>Why it matters</span> {question.w}</p>}
                {question.s && (
                  <div className="cp-suggestion">
                    <p><span>Suggested</span> {question.s}</p>
                    <button type="button" className="share-button" aria-label={`Approve suggestion for question ${i + 1}`} onClick={() => set(i, question.s)}>
                      {approved ? <><Check size={14} strokeWidth={2} aria-hidden="true" /> Approved</> : 'Approve suggestion'}
                    </button>
                  </div>
                )}
                <textarea id={`answer-${i}`} rows={3} placeholder="Write your answer" value={answers[i] || ''} onChange={(e) => set(i, e.target.value)} />
              </section>
            );
          })}
          <div className="cp-reply-bar" role="region" aria-label="Send your answers">
            <span className="share-hint" aria-live="polite">
              {answered === 0 ? 'Answer at least one question first.' : `${answered} of ${data.questions.length} answered. Copy them and paste into your reply.`}
            </span>
            <CopyButton primary label="Copy my answers" text={reply} disabled={!reply} />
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
      {data
        ? <Content key={hash} data={data} />
        : <section className="card share-card"><h1>This link is not valid</h1><p>It may be incomplete or changed. Ask the sender for a new link.</p></section>}
    </main>
  );
}
