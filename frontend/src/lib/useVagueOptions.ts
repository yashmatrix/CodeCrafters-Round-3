import { useRef, useState } from 'react';
import type { EvidenceItem } from '../types';
import { suggestVagueOptions } from './api';
import { optionsNote } from './vagueOptions';

export interface OptionsDraft { loading: boolean; note: string; options: string[] }

/** Drafts live above the list, so closing a row never loses them or costs a second call. */
export function useVagueOptions(requestText: string) {
  const [drafts, setDrafts] = useState<Record<string, OptionsDraft>>({});
  const inFlight = useRef(new Set<string>());
  // Item ids restart with every analysis, so the request text is part of the key.
  const keyOf = (item: EvidenceItem) => JSON.stringify([requestText, item.id, item.quote]);
  const put = (key: string, draft: OptionsDraft) => setDrafts((current) => ({ ...current, [key]: draft }));

  async function suggest(item: EvidenceItem) {
    const key = keyOf(item);
    if (inFlight.current.has(key)) return;
    inFlight.current.add(key);
    put(key, { loading: true, note: 'Asking for options…', options: [] });
    try {
      const response = await suggestVagueOptions(requestText, item);
      put(key, { loading: false, note: optionsNote(response.error, response.dropped), options: response.options });
    } catch (caught) {
      put(key, { loading: false, note: caught instanceof Error ? caught.message : 'Could not get options.', options: [] });
    } finally {
      inFlight.current.delete(key);
    }
  }

  return {
    draftFor: (item: EvidenceItem) => drafts[keyOf(item)],
    suggest,
    dismiss: (item: EvidenceItem) => put(keyOf(item), { loading: false, note: 'Options dismissed.', options: [] }),
  };
}

export type VagueOptionsState = ReturnType<typeof useVagueOptions>;
