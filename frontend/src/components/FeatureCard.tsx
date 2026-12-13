import type { ReactNode } from 'react';

export default function FeatureCard({ title, children }: { title: string; children: ReactNode }) {
  return <article className="feature"><h3>{title}</h3><p>{children}</p></article>;
}
