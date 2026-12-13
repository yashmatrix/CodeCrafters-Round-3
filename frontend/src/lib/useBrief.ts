import { useEffect, useRef } from 'react';
import type { AnalyzeResponse, ClientQuestion } from '../types';
import { briefSections, mergeBrief, withNewSection, type Asked } from './briefText';
import './brief.css';

/** Keeps the brief draft in step with answers without losing hand edits. */
export function useBrief(result: AnalyzeResponse | null, open: ClientQuestion[], draft: string, setDraft: (value: string) => void) {
  const store = useRef({ request: '', own: '', generated: '', asked: new Map() as Asked });
  useEffect(() => {
    const s = store.current;
    if (!result) { s.request = ''; return; }
    if (s.request !== result.original_text) Object.assign(s, { request: result.original_text, own: '', generated: '', asked: new Map() });
    const next = briefSections(result, open, s.asked);
    s.own = mergeBrief(s.own, s.generated, next);
    s.generated = next;
    if (draft !== s.own) setDraft(s.own);
  });
  const edit = (value: string) => { store.current.own = value; setDraft(value); };
  return { edit, reset: () => edit(store.current.generated), addSection: () => edit(withNewSection(store.current.own)) };
}
