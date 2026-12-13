import { useMemo, useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import CopyButton from './CopyButton';
import ShareAddons from './ShareAddons';
import { buildShareText, checklistText, flaggedCount, MAX_LINK, shareLink, type ShareMode } from '../lib/clientShare';
import { download } from '../lib/proposal';
import type { ClientQuestion, EvidenceItem, ProjectType } from '../types';
import './share.css';

interface Props {
  items: EvidenceItem[] | null;
  projectType?: ProjectType;
  questions: ClientQuestion[];
  briefEdited: boolean;
  request: string;
  onRestore: (text: string) => void;
  onReview: () => void;
  onDownloadClientPage: () => void;
}

const MODES: { id: ShareMode; label: string }[] = [
  { id: 'brief', label: 'Brief only' },
  { id: 'questions', label: 'Questions only' },
  { id: 'full', label: 'Full package' },
];

export default function SharePanel({ items, projectType, questions, briefEdited, request, onRestore, onReview, onDownloadClientPage }: Props) {
  const [mode, setMode] = useState<ShareMode>('full');
  const [acknowledged, setAcknowledged] = useState(0);
  const [includeLink, setIncludeLink] = useState(false);

  const list = items ?? [];
  const brief = { title: `Your ${projectType ?? ''} project`, items: list };
  const out = useMemo(() => ({
    selected: buildShareText(mode, brief, questions, list),
    brief: buildShareText('brief', brief, questions, list),
    questions: buildShareText('questions', brief, questions, list),
    full: buildShareText('full', brief, questions, list),
  }), [mode, items, questions, projectType]);

  const empty = !items?.length;
  const flagged = flaggedCount(list);
  const needsAck = flagged > 0 && acknowledged !== flagged;
  const off = empty || needsAck;

  const link = shareLink(window.location.origin, out.selected.payload);
  const tooLong = link.length > MAX_LINK;
  const message = includeLink && !tooLong ? `${out.selected.text}\n\nAnswer online: ${link}` : out.selected.text;
  const downloadBrief = () => download('briefready-brief.md', out.brief.markdown, 'text/markdown;charset=utf-8');

  function openMail() {
    const body = encodeURIComponent(message.replace(/\n/g, '\r\n'));
    window.location.href = `mailto:?subject=${encodeURIComponent('Questions about your project')}&body=${body}`;
  }

  return (
    <section className="card pane-card share-panel">
      <div className="pane-heading"><h3>Share and export</h3></div>

      {empty && <div className="share-box"><p>Nothing to share yet. Paste a request first.</p></div>}

      {!empty && flagged > 0 && (
        <div className="share-box" role="status">
          <p><TriangleAlert size={16} aria-hidden="true" /> <strong>Warning:</strong> {flagged} flagged {flagged === 1 ? 'item is' : 'items are'} unresolved. They are shared as “To be confirmed”.</p>
          <div className="share-actions">
            <button type="button" className="share-link-button" onClick={onReview}>Review flagged items</button>
            {needsAck
              ? <button type="button" className="share-button" onClick={() => setAcknowledged(flagged)}>Share anyway</button>
              : <span>Acknowledged. Sharing is on.</span>}
          </div>
        </div>
      )}

      <fieldset className="share-group">
        <legend>What to share</legend>
        {MODES.map(({ id, label }) => (
          <label className="share-choice" key={id}>
            <input type="radio" name="share-mode" value={id} checked={mode === id} disabled={empty} onChange={() => setMode(id)} />
            {label}
          </label>
        ))}
      </fieldset>

      <label className="share-group">
        <span>Preview of what the client receives</span>
        <textarea className="share-preview" readOnly rows={10} value={empty ? '' : message} />
      </label>
      {briefEdited && <p className="share-hint">Built from reviewed items. Hand edits to the brief draft are not included.</p>}

      <div className="share-group">
        <h4>Client link</h4>
        <p className="share-hint">The link itself holds the content. Nothing is stored, and anyone with the link can read it.</p>
        {!empty && tooLong ? (
          <div className="share-box" role="status">
            <p>This content is too long for a link. Download the Markdown file and send that instead.</p>
            <button type="button" className="share-button" disabled={off} onClick={() => download('briefready-share.md', out.selected.markdown, 'text/markdown;charset=utf-8')}>Download Markdown</button>
          </div>
        ) : (
          <div className="share-actions">
            <CopyButton primary label="Copy client link" text={link} disabled={off} />
            <button type="button" className="share-button" disabled={off} onClick={() => window.open(link, '_blank', 'noopener')}>Preview client page</button>
          </div>
        )}
      </div>

      <div className="share-group">
        <h4>Send directly</h4>
        <label className="share-choice">
          <input type="checkbox" checked={includeLink && !tooLong} disabled={empty || tooLong} onChange={(e) => setIncludeLink(e.target.checked)} />
          Include the client link in the message
        </label>
        <div className="share-actions">
          <button type="button" className="share-button" disabled={off} onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener')}>WhatsApp</button>
          <button type="button" className="share-button" disabled={off} onClick={openMail}>Email</button>
          {typeof navigator.share === 'function' && (
            <button type="button" className="share-button" disabled={off} onClick={() => { navigator.share({ text: message }).catch(() => { /* closed by user */ }); }}>Share…</button>
          )}
        </div>
        {!empty && message.length > 1500 && <p className="share-hint">Long message: some email apps cut it off. Check it before sending.</p>}
      </div>

      <div className="share-group">
        <h4>Copy and download</h4>
        <div className="share-actions">
          <CopyButton label="Copy brief" text={out.brief.text} disabled={off} />
          <CopyButton label="Copy checklist" text={checklistText(out.full.payload)} disabled={off} />
          <CopyButton label="Copy questions" text={out.questions.text} disabled={off} />
          <button type="button" className="share-button" disabled={off} onClick={downloadBrief}>Download brief (.md)</button>
          <button type="button" className="share-button" disabled={off || !questions.some((q) => q.text.trim())} onClick={onDownloadClientPage}>Download client page (.html)</button>
        </div>
      </div>

      <ShareAddons full={out.full.text} request={request} disabled={off} onRestore={onRestore} />
    </section>
  );
}
