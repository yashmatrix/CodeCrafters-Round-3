import type { AnalyzeResponse, ClientQuestion } from '../types';

export type Asked = Map<string, { text: string; itemId?: string }>;
type Result = AnalyzeResponse & { answers?: { question: string; answer: string }[] };

function split(md: string) {
  const [head, ...rest] = md.split(/^(?=## )/m);
  const sections = new Map(rest.map((s) => {
    const [title, ...body] = s.split('\n');
    return [title.slice(3), body.join('\n').replace(/\n+$/, '')] as const;
  }));
  return { head: head.replace(/\n+$/, ''), sections };
}
export const join = (head: string, sections: Map<string, string>) =>
  [head, ...[...sections].map(([title, body]) => `## ${title}\n${body}`)].join('\n\n');

/** One section per feature or fact, and one per question. `asked` remembers questions so answers can be shown. */
export function briefSections(result: Result, open: ClientQuestion[], asked: Asked): string {
  const sections = new Map<string, string>();
  const add = (title: string, body: string) => {
    let name = title.replace(/\n/g, ' ');
    for (let n = 2; sections.has(name); n++) name = `${title} (${n})`;
    sections.set(name, body);
  };
  const evidence = (quote: string | null, source: string) => (quote ? ` _(${source === 'Client reply' ? 'client reply' : 'client'}: “${quote}”)_` : '');

  for (const i of result.items.filter((x) => x.kind !== 'missing')) {
    const state = i.polarity === 'excluded' ? 'Not included' : i.status === 'Confirmed' ? 'Confirmed' : 'To be confirmed';
    add(i.label, `- ${state}${evidence(i.quote, i.source)}`);
  }
  for (const q of open) asked.set(q.key, { text: q.text, itemId: result.items.find((i) => i.questions.some((x) => x.key === q.key))?.id ?? asked.get(q.key)?.itemId });
  for (const [key, q] of asked) {
    if (open.some((x) => x.key === key)) { add(q.text, '- Awaiting answer'); continue; }
    // Still in the analysis but not on screen means the user deleted it.
    if (key.startsWith('custom-') || result.questions.some((x) => x.key === key)) continue;
    const demo = result.answers?.find((a) => a.question === q.text);
    const item = result.items.find((i) => i.id === q.itemId);
    add(q.text, demo ? `- Answer (sample): ${demo.answer}` : item?.quote ? `- Answer: ${item.label}${evidence(item.quote, item.source)}` : '- Answered');
  }
  return join('# Project brief (draft)\n_One section for each feature and question. Answers appear as they come in._', sections);
}

/** Takes changed sections from `next`, keeps hand edits and removals elsewhere, and keeps added sections. */
export function mergeBrief(current: string, previous: string, next: string): string {
  if (!current) return next;
  const cur = split(current), prev = split(previous), gen = split(next);
  const out = new Map<string, string>();
  for (const [title, body] of gen.sections) {
    if (prev.sections.get(title) !== body) out.set(title, body);
    else if (cur.sections.has(title)) out.set(title, cur.sections.get(title)!);
  }
  for (const [title, body] of cur.sections) if (!prev.sections.has(title) && !gen.sections.has(title)) out.set(title, body);
  return join(cur.head, out);
}

export function withNewSection(md: string): string {
  const { sections } = split(md);
  let title = 'New section';
  for (let n = 2; sections.has(title); n++) title = `New section ${n}`;
  return `${md.replace(/\n+$/, '')}\n\n## ${title}\n- `;
}
