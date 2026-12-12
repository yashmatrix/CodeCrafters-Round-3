import type { ReactNode } from 'react';

export default function FeatureCard({ color, title, children }: { color: string; title: string; children: ReactNode }) {
  return <article className="card feature-card"><div className={`feature-sticker ${color}`} /><div className="feature-card-body"><h3>{title}</h3><p>{children}</p></div></article>;
}
