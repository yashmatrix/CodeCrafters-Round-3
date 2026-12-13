import { BriefPreview } from './BriefEditor';
import type { SharePayload } from '../lib/clientShare';

// React escapes every string rendered here. Do not add dangerouslySetInnerHTML.

export function QuestionsReadOnly({ questions }: { questions: SharePayload['questions'] }) {
  if (!questions.length) return <p className="sc-empty">No open questions.</p>;
  return (
    <ol className="sc-questions">
      {questions.map((question, i) => (
        <li key={i}>
          <span className="sc-number" aria-hidden="true">{i + 1}</span>
          <div>
            <p className="sc-question">{question.t}</p>
            {question.s && <p className="sc-suggested"><span>Suggested</span> {question.s}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** What the client receives. The brief and checklist use the same preview as the Brief and Checklist tabs. */
export function SharePreviewDoc({ payload, showQuestions, link }: { payload: SharePayload; showQuestions: boolean; link?: string }) {
  return (
    <div className="sc-doc">
      {payload.brief.length > 0 && (
        <section className="sc-section" aria-label="Project brief">
          <span className="eyebrow">PROJECT BRIEF</span>
          <BriefPreview value={payload.brief.join('\n')} />
        </section>
      )}
      {payload.checklist.length > 0 && (
        <section className="sc-section" aria-label="Deliverables checklist">
          <span className="eyebrow">DELIVERABLES CHECKLIST</span>
          <BriefPreview value={payload.checklist.join('\n')} />
        </section>
      )}
      {showQuestions && (
        <section className="sc-section" aria-label="Questions for you">
          <span className="eyebrow">QUESTIONS FOR YOU</span>
          <QuestionsReadOnly questions={payload.questions} />
        </section>
      )}
      {link && (
        <section className="sc-section sc-link" aria-label="Answer online">
          <span className="eyebrow">ANSWER ONLINE</span>
          <p>{link}</p>
        </section>
      )}
    </div>
  );
}
