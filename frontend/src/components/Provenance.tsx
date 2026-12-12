import type { EvidenceItem } from '../types';

function origin(item: EvidenceItem) {
  if (item.edited) return 'Edited by you';
  if (!item.quote) return 'No client quote';
  return item.source === 'Client reply' ? 'From client reply' : 'Client’s words';
}

export default function Provenance({ items }: { items: EvidenceItem[] }) {
  return (
    <div className="provenance">
      <strong>Where each point came from</strong>
      {items.map((item) => (
        <details key={item.id}>
          <summary>
            <span>{item.label}</span>
            <small>{origin(item)}, {item.status.toLowerCase()}</small>
          </summary>
          {item.quote && <blockquote>“{item.quote}”</blockquote>}
          <p>{item.reason}</p>
          {item.team_note && <p>Our note: {item.team_note}</p>}
        </details>
      ))}
    </div>
  );
}
