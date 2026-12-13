import { useState } from 'react';
import { ChevronRight, CornerDownRight, Quote, StickyNote } from 'lucide-react';
import type { EvidenceItem } from '../types';
import { statusIcon } from './statusMeta';

type Origin = 'words' | 'reply' | 'edited' | 'none';

const ORIGINS: Record<Origin, { label: string; tone: string }> = {
  words: { label: 'Client’s words', tone: 'teal' },
  reply: { label: 'From client reply', tone: 'sky' },
  edited: { label: 'Edited by you', tone: 'purple' },
  none: { label: 'No client quote', tone: 'plain' },
};

function originOf(item: EvidenceItem): Origin {
  if (item.edited) return 'edited';
  if (!item.quote) return 'none';
  return item.source === 'Client reply' ? 'reply' : 'words';
}

export default function Provenance({ items }: { items: EvidenceItem[] }) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  const counts = (Object.keys(ORIGINS) as Origin[]).map((origin) => ({ origin, count: items.filter((item) => originOf(item) === origin).length }));
  const allOpen = items.length > 0 && open.size === items.length;

  function toggle(id: string) {
    setOpen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  return (
    <section className="card pane-card prov" aria-label="Where each point came from">
      <div className="pane-heading">
        <div><span className="eyebrow">TRACEABILITY</span><h3>Where each point came from</h3></div>
        <button className="mini-action" type="button" onClick={() => setOpen(allOpen ? new Set() : new Set(items.map((item) => item.id)))}>{allOpen ? 'Collapse all' : 'Expand all'}</button>
      </div>
      <p className="muted prov-intro">Every point in the brief traces back to the client’s own words, a client reply, or a change you made.</p>

      <div className="prov-summary">
        {counts.map(({ origin, count }) => (
          <div key={origin} className={`prov-stat prov-${ORIGINS[origin].tone}`}>
            <span><i />{ORIGINS[origin].label}</span>
            <strong>{count}</strong>
          </div>
        ))}
      </div>

      {items.length ? (
        <div className="prov-list">
          {items.map((item) => {
            const origin = originOf(item);
            const isOpen = open.has(item.id);
            const panelId = `prov-${item.id}`;
            return (
              <article key={item.id} className={`prov-row prov-row-${item.status.toLowerCase()} ${isOpen ? 'is-open' : ''}`}>
                <button type="button" className="prov-head" aria-expanded={isOpen} aria-controls={panelId} onClick={() => toggle(item.id)}>
                  <span className="prov-status-icon" aria-hidden="true">{statusIcon(item.status, 16)}</span>
                  <span className="prov-title">{item.label}</span>
                  <span className="prov-tags">
                    <span className={`prov-tag prov-${ORIGINS[origin].tone}`}>{ORIGINS[origin].label}</span>
                    <span className={`status-badge status-${item.status.toLowerCase()}`}>{item.status}</span>
                  </span>
                  <ChevronRight size={16} strokeWidth={1.75} className={isOpen ? 'prov-chevron is-open' : 'prov-chevron'} aria-hidden="true" />
                </button>
                {isOpen && (
                  <div className="prov-body" id={panelId}>
                    {item.quote && (
                      <div className="prov-block">
                        <span className="eyebrow">{item.source === 'Client reply' ? 'FROM THE CLIENT’S REPLY' : 'IN THE CLIENT’S WORDS'}</span>
                        <blockquote><Quote size={14} strokeWidth={1.75} />{item.quote}</blockquote>
                      </div>
                    )}
                    <div className="prov-block">
                      <span className="eyebrow">WHY IT IS LABELLED {item.status.toUpperCase()}</span>
                      <p><CornerDownRight size={14} strokeWidth={1.75} />{item.reason}</p>
                    </div>
                    {item.team_note && (
                      <div className="prov-block">
                        <span className="eyebrow">OUR NOTE</span>
                        <p><StickyNote size={14} strokeWidth={1.75} />{item.team_note}</p>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : <p className="empty-note">No points yet.</p>}
    </section>
  );
}
