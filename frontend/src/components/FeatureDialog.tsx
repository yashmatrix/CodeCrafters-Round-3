import { useEffect, useRef } from 'react';
import {
  Calculator,
  ClipboardList,
  FileText,
  MessageCircleQuestion,
  RefreshCw,
  Share2,
  ShieldCheck,
  X,
  type LucideIcon,
} from 'lucide-react';
import './feature-dialog.css';

interface Props {
  onClose: () => void;
}

interface FeaturePoint {
  label: string;
  detail: string;
}

interface FeatureGroup {
  title: string;
  items: FeaturePoint[];
}

interface FeatureSection {
  number: string;
  title: string;
  description: string;
  icon: LucideIcon;
  groups: FeatureGroup[];
  note?: string;
  wide?: boolean;
}

const SECTIONS: FeatureSection[] = [
  {
    number: '01',
    title: 'Request Input',
    description: 'Start with what the client actually sent. BriefReady turns an informal message or a detailed project description into something you can inspect.',
    icon: ClipboardList,
    groups: [
      {
        title: 'Bring in the request',
        items: [
          { label: 'Paste the brief', detail: 'Use a quick, informal note or a detailed client project request.' },
          { label: 'Up to 4,000 characters', detail: 'A live character count shows how much room is left.' },
          { label: 'English or mixed Hinglish', detail: 'Keep the language your client naturally uses.' },
          { label: 'No account required', detail: 'Open the app and get started without signing up.' },
        ],
      },
      {
        title: 'Choose and analyse',
        items: [
          { label: 'Project type', detail: 'Let BriefReady detect it, or choose Website, App, Design, or Content yourself.' },
          { label: 'Built-in examples', detail: 'Try sample requests, including a vague brief, an online store, a mobile app, and Hinglish.' },
          { label: 'Analyse the request', detail: 'Extract requirements, surface ambiguous wording, and prepare the next review steps.' },
        ],
      },
    ],
  },
  {
    number: '02',
    title: 'Evidence-Based Requirement Analysis',
    description: 'Every extracted point is checked against the client’s own words. Uncertain AI interpretations stay open for human review instead of being promoted to facts.',
    icon: ShieldCheck,
    wide: true,
    groups: [
      {
        title: 'Three requirement classifications',
        items: [
          { label: 'Confirmed', detail: 'Clearly stated requirements supported by verified quotes from the request or a reviewed client reply.' },
          { label: 'Unclear', detail: 'Requirements with vague, conditional, contradictory, negated, or otherwise uncertain wording.' },
          { label: 'Missing', detail: 'Important decisions that the client has not specified.' },
        ],
      },
      {
        title: 'Three verification gates',
        items: [
          { label: '01 · Exact quote verification', detail: 'Check that each quoted piece of evidence matches the original request.' },
          { label: '02 · Interpretation checks', detail: 'Look for negation, conditional language, conflicting dates or numbers, and tensions in scope.' },
          { label: '03 · Project-type checklist', detail: 'Use Website, App, Design, or Content checklists to surface decisions that are still missing.' },
        ],
      },
      {
        title: 'Review, edit, and trace',
        items: [
          { label: 'Linked source highlighting', detail: 'Select a highlighted passage in the original request to jump to the requirement it supports.' },
          { label: 'Clarity and scope-risk scores', detail: 'See the overall risk level and how much of the brief is settled.' },
          { label: 'Review statistics', detail: 'Track confirmed items, vague terms, conflicts, flagged items, and undecided requirements.' },
          { label: 'Human control', detail: 'Edit, add, or delete requirements; review suggested interpretations and choose between conflicting values.' },
          { label: 'Client-confirmation notes', detail: 'Record what the client confirmed before treating a manually added or uncertain point as settled.' },
          { label: 'Evidence provenance', detail: 'See whether a requirement came from the original request, a client reply, a checklist, or a manual update.' },
        ],
      },
    ],
    note: 'A plausible AI interpretation is not proof. Anything that fails a verification check remains Unclear or Missing until a person reviews it and, where needed, records the client’s confirmation.',
  },
  {
    number: '03',
    title: 'Client Questions',
    description: 'Turn gaps in the request into specific questions that help the client make the decisions needed to define the work.',
    icon: MessageCircleQuestion,
    groups: [
      {
        title: 'Prepare useful questions',
        items: [
          { label: 'Automatic clarification', detail: 'Generate questions from missing and unresolved requirements.' },
          { label: 'Priority levels', detail: 'Sort questions by High, Medium, and Low priority.' },
          { label: 'Edit the question list', detail: 'Rewrite, add, delete, and copy questions before sending them.' },
          { label: 'Why it matters', detail: 'Each question can explain the scope or delivery decision it affects.' },
          { label: 'Suggested defaults', detail: 'Show a possible starting point, clearly marked as a suggestion rather than a client-confirmed fact.' },
          { label: 'AI-assisted rewriting', detail: 'Polish question wording when the optional AI rewriting service is configured.' },
          { label: 'Ready-to-send formats', detail: 'Prepare email and WhatsApp messages, or download a standalone HTML page containing the questions.' },
        ],
      },
    ],
  },
  {
    number: '04',
    title: 'Answer-Back Loop',
    description: 'The brief can keep evolving after the first analysis. Bring the client’s response back into the same workflow and review what changed.',
    icon: RefreshCw,
    groups: [
      {
        title: 'Continue the conversation',
        items: [
          { label: 'Paste the client’s reply', detail: 'Bring the response directly into BriefReady—no separate spreadsheet or re-entry needed.' },
          { label: 'Match open questions', detail: 'Relate the reply to the clarification questions that are still unanswered.' },
          { label: 'Verify again', detail: 'Run the evidence and interpretation checks against the new information.' },
          { label: 'Keep the source', detail: 'Accepted information is added with the client reply recorded as its source.' },
          { label: 'Review AI matches', detail: 'AI-suggested matches remain drafts until a person accepts or edits them.' },
          { label: 'Compare before and after', detail: 'Inspect requirement changes and see how the clarity score moves after the reply is applied.' },
        ],
      },
    ],
  },
  {
    number: '05',
    title: 'Project Brief and Checklist',
    description: 'Turn reviewed requirements into working documents that you can edit, copy, and share with the client or your team.',
    icon: FileText,
    groups: [
      {
        title: 'Generate and shape the documents',
        items: [
          { label: 'Editable project brief', detail: 'Build a structured brief with sections drawn from confirmed requirements.' },
          { label: 'Separate deliverables checklist', detail: 'Keep a practical checklist alongside the narrative brief.' },
          { label: 'Honest uncertainty', detail: 'Place unresolved details under “To be confirmed” rather than filling gaps with assumptions.' },
          { label: 'Make it yours', detail: 'Edit generated content, add sections, and switch between Form and Markdown/source views.' },
          { label: 'Copy and download', detail: 'Copy the content or download Markdown files for the brief and checklist.' },
          { label: 'Reset safely', detail: 'Restore edited content to the latest generated version when you want to discard manual changes.' },
          { label: 'Trace every point', detail: 'Keep requirement provenance and supporting evidence connected to the brief.' },
        ],
      },
    ],
  },
  {
    number: '06',
    title: 'Proposal Builder and Project Estimation',
    description: 'Build a transparent estimate from the project scope, then prepare a client-facing proposal and retain a record of approved versions.',
    icon: Calculator,
    wide: true,
    groups: [
      {
        title: 'Scope and estimate',
        items: [
          { label: 'Module-by-module scope', detail: 'Break the project into modules and tasks, with an estimated number of hours and price for each.' },
          { label: 'Estimate ranges', detail: 'Compare minimum, most-likely, and maximum hours and pricing.' },
          { label: 'Your rates and overrides', detail: 'Set a custom hourly rate, then override hours or prices manually for individual modules.' },
          { label: 'Scope decisions', detail: 'Mark work as confirmed, optional, excluded, or still needing review.' },
          { label: 'Budget comparison', detail: 'Compare the estimate with the client’s stated budget and identify possible cuts or phases.' },
          { label: 'Add-ons and extra scope', detail: 'Spot additional scope and possible add-ons before they become surprises.' },
          { label: 'Package choices', detail: 'Present an Essential option alongside other package options.' },
          { label: 'AI-assisted breakdowns', detail: 'Request an AI-suggested task breakdown for unmatched work when the service is available.' },
        ],
      },
      {
        title: 'Timeline, pricing, and terms',
        items: [
          { label: 'Business and proposal settings', detail: 'Add business details, contact information, GSTIN, and proposal preferences.' },
          { label: 'Cost adjustments', detail: 'Configure GST, contingency, delivery buffers, and client-review waiting time.' },
          { label: 'Project timeline', detail: 'Estimate build time, review time, buffer, and the overall delivery window.' },
          { label: 'Payment schedule', detail: 'Set payment milestones and the payment instructions shown in the proposal.' },
          { label: 'Language and terms', detail: 'Prepare the proposal in English or Hinglish and edit its terms and conditions.' },
        ],
      },
      {
        title: 'Preview, approval, and history',
        items: [
          { label: 'Two working views', detail: 'Switch between a client-facing proposal and the internal estimate breakdown.' },
          { label: 'Proposal preview and approval', detail: 'Preview the proposal and track whether the client has approved the brief.' },
          { label: 'Share the proposal', detail: 'Create a client link and export Markdown, HTML, or a print/PDF version.' },
          { label: 'Approved versions', detail: 'Save approved proposal versions, compare changes, and record change orders.' },
          { label: 'Improve future estimates', detail: 'Log actual project hours against estimates to help calibrate later estimates.' },
        ],
      },
    ],
    note: 'BriefReady helps prepare estimates and payment instructions. It does not collect payments or provide electronic contract signatures.',
  },
  {
    number: '07',
    title: 'Sharing and Export',
    description: 'Choose exactly what the client sees, review the unresolved points, and send the finished material in a format that fits the conversation.',
    icon: Share2,
    wide: true,
    groups: [
      {
        title: 'Choose what to share',
        items: [
          { label: 'Brief Only', detail: 'Share the project brief without the question list.' },
          { label: 'Questions Only', detail: 'Send just the outstanding client questions.' },
          { label: 'Full Package', detail: 'Combine the brief, checklist, and questions in one hand-off.' },
          { label: 'Client and source previews', detail: 'Review the client-facing version or inspect the Markdown/source before sharing.' },
        ],
      },
      {
        title: 'Send and export',
        items: [
          { label: 'Copy individual content', detail: 'Copy the brief, deliverables checklist, or questions separately.' },
          { label: 'Client link and preview', detail: 'Generate and copy a shareable client link, then open its client-facing preview page.' },
          { label: 'Messages and device sharing', detail: 'Prepare WhatsApp or email messages and use native device sharing where supported.' },
          { label: 'Downloadable formats', detail: 'Download Markdown files and standalone HTML question pages, or export the full package as text or Word-compatible content.' },
          { label: 'Print or save as PDF', detail: 'Use the print flow to create a paper copy or save a document as PDF.' },
        ],
      },
      {
        title: 'Keep the hand-off responsible',
        items: [
          { label: 'Review unresolved flags', detail: 'Check flagged items before sharing; BriefReady asks you to acknowledge unresolved flags.' },
          { label: 'Browser-local history', detail: 'Save previous requests in this browser and restore one when you need to revisit it.' },
          { label: 'No silent assumptions', detail: 'Flagged or unresolved information is presented as “To be confirmed”, never silently converted into confirmed facts.' },
        ],
      },
    ],
    note: 'A client link contains the content encoded for sharing. Treat it like any shareable document: anyone who has the link can read it.',
  },
];

export default function FeatureDialog({ onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  function close() {
    ref.current?.close();
  }

  return (
    <dialog
      id="feature-dialog"
      ref={ref}
      className="feature-dialog"
      aria-labelledby="feature-dialog-title"
      aria-describedby="feature-dialog-description"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) close();
      }}
    >
      <div className="feature-dialog__header">
        <div className="feature-dialog__intro">
          <p className="feature-dialog__eyebrow">BRIEFREADY <span>/</span> PRODUCT GUIDE</p>
          <h2 id="feature-dialog-title">Everything you can do with BriefReady</h2>
          <p id="feature-dialog-description">From an informal client request to a clear, evidence-backed project brief and proposal.</p>
        </div>
        <button className="icon-button feature-dialog__close" type="button" aria-label="Close feature guide" onClick={close}>
          <X size={17} strokeWidth={1.75} />
        </button>
      </div>

      <div className="feature-dialog__body">
        <aside className="feature-dialog__index">
          <p className="feature-dialog__index-label">IN THIS GUIDE</p>
          <nav aria-label="Feature guide sections">
            <ol>
              {SECTIONS.map((section) => (
                <li key={section.number}>
                  <a href={`#feature-title-${section.number}`}>
                    <span>{section.number}</span>
                    <span>{section.title}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>

        <div className="feature-dialog__main">
          <div className="feature-dialog__summary">
            <span>THE WORKFLOW</span>
            <p>Seven connected steps, from the first client message to a proposal you can review and share.</p>
          </div>

          <div className="feature-dialog__grid">
          {SECTIONS.map((section) => {
            const Icon = section.icon;
            return (
              <article
                className={`feature-card${section.wide ? ' feature-card--wide' : ''}`}
                key={section.number}
                aria-labelledby={`feature-title-${section.number}`}
              >
                <header className="feature-card__header">
                  <span className="feature-card__icon" aria-hidden="true"><Icon size={19} strokeWidth={1.7} /></span>
                  <div>
                    <span className="feature-card__number">{section.number} <i>/ 07</i></span>
                    <h3 id={`feature-title-${section.number}`}>{section.title}</h3>
                  </div>
                </header>
                <p className="feature-card__description">{section.description}</p>

                <div className={`feature-card__groups${section.wide ? ' feature-card__groups--wide' : ''}`}>
                  {section.groups.map((group) => (
                    <section className="feature-group" key={group.title} aria-label={group.title}>
                      <h4>{group.title}</h4>
                      <ul>
                        {group.items.map((item) => (
                          <li key={item.label}>
                            <strong>{item.label}</strong>
                            <span>{item.detail}</span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>

                {section.note && <p className="feature-card__note"><ShieldCheck size={15} strokeWidth={1.8} aria-hidden="true" /><span>{section.note}</span></p>}
              </article>
            );
          })}
        </div>

          <div className="feature-dialog__footer">
            <span><ShieldCheck size={15} strokeWidth={1.8} aria-hidden="true" /> Evidence first. Human review where it matters.</span>
            <span>BRIEFREADY / 07 STEPS</span>
          </div>
        </div>
      </div>
    </dialog>
  );
}
