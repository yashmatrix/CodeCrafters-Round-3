import { useEffect, useMemo, useRef, useState } from 'react';
import Provenance from './components/Provenance';
import SharePanel from './components/SharePanel';
import { answersFromReply } from './lib/clientShare';
import RequirementsReview, { type NewRequirement } from './components/RequirementsReview';
import { Code, Copy, LoaderCircle, Mail, MessageCircle, PencilLine, Plus, Trash2 } from 'lucide-react';
import BriefEditor, { type OutputView } from './components/BriefEditor';
import ConfirmDialog from './components/ConfirmDialog';
import Select from './components/Select';
import ProposalPanel from './components/ProposalPanel';
import { resolveDemo } from './lib/demo';
import { useBrief } from './lib/useBrief';
import { useVagueOptions } from './lib/useVagueOptions';
import MessageDialog, { type Channel } from './components/MessageDialog';
import { analyzeRequest, applyReply, rewriteQuestions } from './lib/api';
import QuestionRewrite, { type Rewrite } from './components/QuestionRewrite';
import ReplySuggestions from './components/ReplySuggestions';
import { aiReplyNote, applySuggestion, draftTarget, rewriteNote } from './lib/replySuggestions';
import HeroBackground from './components/HeroBackground';
import HowItWorks from './components/HowItWorks';
import ScrollCue from './components/ScrollCue';
import SplitWords from './components/SplitWords';
import CountUp from './components/CountUp';
import EvidenceGuide, { SiteFooter } from './components/EvidenceGuide';
import FeatureDialog from './components/FeatureDialog';
import StageNav, { type NextStep, type Stage, type StageEntry } from './components/StageNav';
import type {
  AnalyzeResponse,
  ClientQuestion,
  ClarityScore,
  EvidenceItem,
  ProjectType,
  ReplyResponse,
  ReplySuggestion,
  Polarity,
  Status,
} from './types';

const EXAMPLES = [
  { label: 'Vague request', value: 'Build a modern website quickly.' },
  {
    label: 'Online store',
    value: 'Build an online store. I do not want a payment gateway. We can launch on 15 December, or maybe end of January if the content is late.',
  },
  {
    label: 'Mobile app',
    value: 'Need a mobile app for my gym: simple and clean, with login, bookings, payments, chat and a dashboard, ASAP. Budget ₹50,000. Maybe a newsletter if there is time. Make it 3 screens only. 5 screens would be better.',
  },
  {
    label: 'Hinglish',
    value: 'Mujhe ek online store banana hai, jaldi chahiye. Payment gateway nahi chahiye. Budget kam hai, sasta karo.',
  },
];

function recomputeScore(items: EvidenceItem[]): ClarityScore {
  const total = items.length;
  const confirmed = items.filter((item) => item.status === 'Confirmed').length;
  const undecided = total - confirmed;
  const ratio = total ? undecided / total : 0;
  return {
    confirmed,
    total,
    vague_terms: items.filter((item) => item.kind === 'vague' && item.status !== 'Confirmed').length,
    conflicts: new Set(items.filter((item) => item.group_id).map((item) => item.group_id)).size,
    flagged: items.filter((item) => item.flags.length > 0).length,
    undecided,
    risk: ratio > 0.6 ? 'High' : ratio > 0.3 ? 'Medium' : 'Low',
  };
}

function briefFromItems(items: EvidenceItem[]) {
  const confirmed = items.filter((item) => item.status === 'Confirmed');
  const unresolved = items.filter((item) => item.status !== 'Confirmed');
  const section = (predicate: (item: EvidenceItem) => boolean) => {
    const values = confirmed.filter(predicate).map((item) => {
      const quoted = item.quote ? ` _(${item.source === 'Client reply' ? 'client reply' : 'client'}: “${item.quote}”)_` : '';
      const evidence = quoted + (item.team_note ? ` (our note: ${item.team_note})` : '');
      return `- ${item.label}${evidence}`;
    });
    return values.length ? values.join('\n') : '- To be confirmed';
  };
  return [
    '# Project brief (draft)',
    '_Built from confirmed facts only. Unresolved points are listed under To be confirmed._',
    '',
    '## Deliverables',
    section((item) => item.kind === 'deliverable' && item.polarity === 'required'),
    '',
    '## In scope',
    section((item) => item.kind === 'feature' && item.polarity === 'required'),
    '',
    '## Out of scope',
    section((item) => item.polarity === 'excluded'),
    '',
    '## Dates, numbers and decisions',
    section((item) => item.kind === 'number' || item.kind === 'decision'),
    '',
    '## To be confirmed',
    unresolved.length ? unresolved.map((item) => `- ${item.label}: ${item.status}`).join('\n') : '- Nothing outstanding',
  ].join('\n');
}

function checklistFromItems(items: EvidenceItem[]) {
  return [
    '# Deliverables checklist',
    ...items.map((item) => `${item.status === 'Confirmed' ? '- [x]' : '- [ ]'} ${item.label}${item.polarity === 'excluded' ? ' (excluded)' : item.status !== 'Confirmed' ? ' (to be confirmed)' : ''}`),
  ].join('\n');
}

const isCustom = (question: ClientQuestion) => question.key.startsWith('custom-');

function questionsMarkdown(questions: ClientQuestion[]) {
  if (!questions.length) return '# Questions for the client\nNo open questions.';
  const priorities = ['', 'Low', 'Medium', 'High'];
  return [
    '# Questions for the client',
    ...questions.map((question, index) => [
      `${index + 1}. [${priorities[question.priority]}] ${question.text}`,
      question.why && `   - Why it matters: ${question.why}`,
      question.suggested_default && `   - Suggested default (a suggestion, not a fact): ${question.suggested_default}`,
    ].filter(Boolean).join('\n')),
  ].join('\n');
}

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const field = document.createElement('textarea');
    field.value = value;
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.appendChild(field);
    field.select();
    document.execCommand('copy');
    field.remove();
  }
}

function downloadFile(filename: string, data: string, mime = 'text/markdown;charset=utf-8') {
  const blob = new Blob([data], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] || character);
}

function makeClientPage(questions: ClientQuestion[]) {
  const cards = questions.map((question, index) => `
    <section class="question">
      <strong>${index + 1}. ${escapeHtml(question.text)}</strong>
      ${question.why ? `<p>${escapeHtml(question.why)}</p>` : ''}
      <textarea rows="3" aria-label="Answer ${index + 1}" id="answer-${index}"></textarea>
      ${question.suggested_default ? `<button type="button" onclick="document.getElementById('answer-${index}').value=${escapeHtml(JSON.stringify(question.suggested_default))}">Use suggestion: ${escapeHtml(question.suggested_default)}</button>` : ''}
    </section>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Questions about your project</title><style>
    body{font:17px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;background:#0A0A0C;color:#C9C9D0;max-width:720px;margin:0 auto;padding:28px;color-scheme:dark}
    h1{font-family:Georgia,"Times New Roman",serif;color:#EDEDF0;letter-spacing:-.02em;line-height:1.1;text-wrap:balance}.question{background:#131316;border:1px solid #2A2A31;border-radius:12px;padding:20px;margin:16px 0}
    p{color:#8A8A93}textarea{box-sizing:border-box;width:100%;font:inherit;border:1px solid #74747F;border-radius:8px;padding:10px;margin:10px 0;background:#0F0F12;color:#EDEDF0}
    button{font:600 16px system-ui,sans-serif;min-height:44px;border:1px solid #74747F;border-radius:8px;padding:10px 16px;background:#1C1C21;color:#EDEDF0;cursor:pointer}button:focus-visible,textarea:focus-visible{outline:2px solid #EDEDF0;outline-offset:2px}
    .primary{background:#fff;color:#0A0A0C;border:0}.note{color:#8A8A93;font-size:14px}
  </style></head><body><h1>A few quick questions</h1><p>Please answer in your own words. Suggested answers are only suggestions: use them or replace them.</p>${cards}
  <button class="primary" type="button" onclick="copyAnswers()">Copy my answers</button> <span class="note" id="message" aria-live="polite"></span>
  <script>function copyAnswers(){const values=[${questions.map((_, index) => `document.getElementById('answer-${index}').value.trim()`).join(',')}].filter(Boolean);const text=values.join('. ');if(navigator.clipboard){navigator.clipboard.writeText(text).then(()=>document.getElementById('message').textContent='Copied. Send this to your freelancer.')}else{window.prompt('Copy your answers',text)}}</script></body></html>`;
}

function App() {
  const [requestText, setRequestText] = useState('');
  const [projectType, setProjectType] = useState<ProjectType>('auto');
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [activeTab, setActiveTab] = useState<'brief' | 'list'>('brief');
  const [stage, setStage] = useState<Stage>('request');
  const [briefDraft, setBriefDraft] = useState('');
  const [checklistDraft, setChecklistDraft] = useState('');
  const [briefEdited, setBriefEdited] = useState(false);
  const [checklistEdited, setChecklistEdited] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [replyResult, setReplyResult] = useState<ReplyResponse | null>(null);
  const [aiReply, setAiReply] = useState<{ request: string; note: string; drafts: ReplySuggestion[] } | null>(null);
  const [loading, setLoading] = useState(false);
  const [replyLoading, setReplyLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);
  const [focusItem, setFocusItem] = useState<{ id: string; tick: number } | null>(null);
  const [customQuestions, setCustomQuestions] = useState<ClientQuestion[]>([]);
  const [deletedKeys, setDeletedKeys] = useState<string[]>([]);
  const [questionNotes, setQuestionNotes] = useState<Record<string, string>>({});
  const [channel, setChannel] = useState<Channel | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ClientQuestion | null>(null);
  const [outputView, setOutputView] = useState<OutputView>('form');
  const [showProposal, setShowProposal] = useState(false);
  const [showFeatures, setShowFeatures] = useState(false);
  const [rewrites, setRewrites] = useState<{ request: string; note: string; byKey: Record<string, Rewrite> }>({ request: '', note: '', byKey: {} });
  const [rewriting, setRewriting] = useState(false);
  const replySectionRef = useRef<HTMLDivElement | null>(null);
  const [overHero, setOverHero] = useState(true);
  const [navMenuOpen, setNavMenuOpen] = useState(false);
  useEffect(() => {
    const check = () => setOverHero((document.getElementById('top')?.getBoundingClientRect().bottom ?? 0) > 64);
    check();
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => { window.removeEventListener('scroll', check); window.removeEventListener('resize', check); };
  }, []);
  useEffect(() => {
    if (!navMenuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNavMenuOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [navMenuOpen]);
  const vagueOptions = useVagueOptions(result?.original_text ?? '');
  const brief = useBrief(result, [...(result?.questions ?? []).filter((q) => !deletedKeys.includes(q.key)), ...customQuestions].filter((q) => q.text.trim()), briefDraft, setBriefDraft);

  const questions = [
    ...(result?.questions ?? []).filter((question) => !deletedKeys.includes(question.key)).sort((a, b) => b.priority - a.priority),
    ...customQuestions,
  ];
  const writtenQuestions = questions.filter((question) => question.text.trim());
  const currentMarkdown = useMemo(() => {
    if (!result) return '';
    return activeTab === 'brief' ? briefDraft : checklistDraft;
  }, [activeTab, briefDraft, checklistDraft, result]);

  function replaceItems(items: EvidenceItem[], questionList?: ClientQuestion[]) {
    if (!result) return;
    const next: AnalyzeResponse = {
      ...result,
      items,
      questions: questionList ?? deriveQuestions(items),
      score: recomputeScore(items),
    };
    setResult(next);
    if (!briefEdited) setBriefDraft(briefFromItems(items));
    if (!checklistEdited) setChecklistDraft(checklistFromItems(items));
    setReplyResult(null);
  }

  function deriveQuestions(items: EvidenceItem[]) {
    const byKey = new Map<string, ClientQuestion>();
    items.filter((item) => item.status !== 'Confirmed').forEach((item) => {
      item.questions.forEach((question) => {
        if (!byKey.has(question.key)) byKey.set(question.key, question);
      });
    });
    return [...byKey.values()].sort((a, b) => b.priority - a.priority || a.text.localeCompare(b.text));
  }

  async function runAnalysis(text = requestText) {
    if (!text.trim()) {
      setError('Paste a project request before analyzing it.');
      return;
    }
    setLoading(true);
    setError('');
    setNotice('');
    setReplyResult(null);
    setAiReply(null);
    setRewrites({ request: '', note: '', byKey: {} });
    setNoteDrafts({});
    setReplyText('');
    try {
      const response = await analyzeRequest(text.trim(), projectType);
      setResult(response);
      setCustomQuestions([]);
      setDeletedKeys([]);
      setQuestionNotes({});
      setStage('review');
      setActiveTab('brief');
      setBriefDraft(briefFromItems(response.items));
      setChecklistDraft(checklistFromItems(response.items));
      setBriefEdited(false);
      setChecklistEdited(false);
      setRequestText(text.trim());
      setTimeout(() => document.getElementById('app')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not analyze this request.');
    } finally {
      setLoading(false);
    }
  }

  function updateItem(itemId: string, updater: (item: EvidenceItem) => EvidenceItem) {
    if (!result) return;
    const nextItems = result.items.map((item) => item.id === itemId ? updater({ ...item }) : item);
    replaceItems(nextItems);
  }

  function saveItemEdit(item: EvidenceItem, rawLabel: string, nextStatus: Status) {
    const label = rawLabel.trim();
    if (!label) {
      setNotice('A requirement needs a description.');
      return false;
    }
    const labelChanged = label !== item.label;
    const statusChanged = nextStatus !== item.status;
    if (!labelChanged && !statusChanged) return true;
    if (statusChanged && nextStatus === 'Confirmed') {
      const locked = item.flags.length > 0 || item.kind === 'missing' || item.kind === 'vague' || !item.quote;
      if (locked) {
        setNotice('This item cannot be auto-confirmed. Accept a suggested reading where available, or add a note recording the client’s confirmation.');
        return false;
      }
    }
    updateItem(item.id, (current) => {
      const next: EvidenceItem = { ...current, label, status: nextStatus, edited: true };
      if (statusChanged && nextStatus === 'Confirmed') next.reason = 'Manually marked Confirmed after review; quote is present.';
      // A reworded claim must be reviewed again before it counts as Confirmed.
      if (labelChanged && nextStatus === 'Confirmed') {
        next.status = 'Unclear';
        next.flags = [{ type: 'fuzzy', message: 'Description edited after confirmation. Add a client confirmation note.' }];
      }
      return next;
    });
    setNotice(labelChanged && nextStatus === 'Confirmed'
      ? 'Description changed, so this item moved back to Unclear until the client confirms it.'
      : 'Item updated. The generated brief uses Confirmed items only.');
    return true;
  }

  function deleteItem(item: EvidenceItem) {
    if (!result) return;
    let nextItems = result.items.filter((candidate) => candidate.id !== item.id);
    if (item.group_id) {
      // A conflict needs two sides: if only one is left, it is no longer in conflict.
      const remaining = nextItems.filter((candidate) => candidate.group_id === item.group_id);
      if (remaining.length === 1) {
        nextItems = nextItems.map((candidate) => candidate.group_id === item.group_id ? {
          ...candidate,
          group_id: null,
          flags: candidate.flags.filter((flag) => flag.type !== 'conflict' && flag.type !== 'tension'),
        } : candidate);
      }
    }
    replaceItems(nextItems);
    setNotice(`Removed “${item.label}”.`);
  }

  function addRequirement(draft: NewRequirement) {
    if (!result) return false;
    const label = draft.label.trim();
    const note = draft.note.trim();
    if (!label) {
      setNotice('Describe the requirement before adding it.');
      return false;
    }
    if (draft.status === 'Confirmed' && !note) {
      setNotice('A requirement you add can only be Confirmed with a note on how the client confirmed it.');
      return false;
    }
    const id = `manual-${Date.now().toString(36)}`;
    const open = draft.status !== 'Confirmed';
    const item: EvidenceItem = {
      id,
      key: null,
      label,
      kind: draft.kind,
      status: draft.status,
      polarity: open ? 'undecided' : 'required',
      quote: null,
      start: null,
      end: null,
      source: open ? 'Added manually' : 'Client confirmation note',
      reason: open ? 'Added by you. The client has not settled this yet.' : 'Added by you; you recorded that the client confirmed this point.',
      flags: [],
      questions: open ? [{
        key: `question-${id}`,
        text: draft.status === 'Missing' ? `What is the decision on: ${label}?` : `Can you clarify: ${label}?`,
        why: 'You added this requirement and it still needs the client’s answer.',
        suggested_default: 'To be decided with the client',
        priority: 2,
      }] : [],
      suggested_reading: null,
      group_id: null,
      condition: null,
      edited: true,
      team_note: open ? null : note,
    };
    replaceItems([...result.items, item]);
    setFocusItem({ id, tick: Date.now() });
    setNotice('Requirement added.');
    return true;
  }

  function acceptSuggestedReading(item: EvidenceItem) {
    updateItem(item.id, (current) => ({
      ...current,
      status: 'Confirmed',
      polarity: current.suggested_reading || current.polarity,
      flags: [],
      questions: [],
      reason: `You accepted the suggested reading: ${current.suggested_reading || 'required'}.`,
      edited: true,
      group_id: null,
      suggested_reading: null,
    }));
    setNotice('Suggested interpretation accepted. This user decision is now reflected in the draft.');
  }

  function useConflictValue(item: EvidenceItem) {
    if (!result || !item.group_id) return;
    const chosen = result.items.find((candidate) => candidate.id === item.id);
    const nextItems = result.items
      .filter((candidate) => candidate.group_id !== item.group_id || candidate.id === item.id)
      .map((candidate) => candidate.id === item.id ? {
        ...candidate,
        status: 'Confirmed' as Status,
        flags: [],
        questions: [],
        group_id: null,
        reason: 'You selected this value and removed the conflicting alternatives.',
        edited: true,
      } : candidate);
    replaceItems(nextItems);
    setNotice(`Selected “${chosen?.quote || chosen?.label}” and removed the competing value(s).`);
  }

  function confirmWithNote(item: EvidenceItem) {
    const note = (noteDrafts[item.id] || '').trim();
    if (!note) {
      setNotice('Add a short note explaining how the client confirmed this item.');
      return;
    }
    if (!result) return;
    const baseItems = item.group_id
      ? result.items.filter((candidate) => candidate.group_id !== item.group_id || candidate.id === item.id)
      : result.items;
    const nextItems = baseItems.map((candidate) => candidate.id === item.id ? {
      ...candidate,
      kind: candidate.kind === 'missing' || candidate.kind === 'vague' ? 'decision' as const : candidate.kind,
      status: 'Confirmed' as Status,
      polarity: candidate.polarity === 'undecided' ? 'required' as const : candidate.polarity,
      flags: [],
      questions: [],
      source: candidate.quote ? candidate.source : 'Client confirmation note',
      label: candidate.label.replace(/^Vague: /, 'Clarified: '),
      reason: 'A human reviewer recorded that the client confirmed this point.',
      team_note: note,
      edited: true,
      group_id: null,
    } : candidate);
    replaceItems(nextItems);
    setNoteDrafts((current) => ({ ...current, [item.id]: '' }));
    setNotice('Client confirmation note recorded. The brief now includes this item.');
  }

  function editQuestion(key: string, text: string) {
    if (!result) return;
    if (key.startsWith('custom-')) {
      setCustomQuestions((current) => current.map((question) => question.key === key ? { ...question, text } : question));
      return;
    }
    const items = result.items.map((item) => ({
      ...item,
      questions: item.questions.map((question) => question.key === key ? { ...question, text } : question),
    }));
    const updatedQuestions = result.questions.map((question) => question.key === key ? { ...question, text } : question);
    setResult({ ...result, items, questions: updatedQuestions });
  }

  function setQuestionPriority(key: string, priority: number) {
    if (!result) return;
    if (key.startsWith('custom-')) {
      setCustomQuestions((current) => current.map((question) => question.key === key ? { ...question, priority } : question));
      return;
    }
    const items = result.items.map((item) => ({
      ...item,
      questions: item.questions.map((question) => question.key === key ? { ...question, priority } : question),
    }));
    const updatedQuestions = result.questions.map((question) => question.key === key ? { ...question, priority } : question);
    setResult({ ...result, items, questions: updatedQuestions });
  }

  async function rewriteWithAi() {
    if (!result) return;
    const request = result.original_text;
    // Accepted rewrites are not sent again, so the toggle always returns to the true original.
    const kept = rewrites.request === request ? rewrites.byKey : {};
    const sent = writtenQuestions.filter((question) => question.text.length <= 500 && !kept[question.key]?.accepted).slice(0, 40)
      .map(({ key, text }) => ({ key, text }));
    if (!sent.length) return;
    setRewriting(true);
    setRewrites((current) => ({ request, note: 'Rewriting…', byKey: current.request === request ? current.byKey : {} }));
    try {
      const response = await rewriteQuestions(request, sent);
      const made = Object.fromEntries(sent.filter(({ key }) => response.rewrites[key])
        .map(({ key, text }) => [key, { original: text, rewrite: response.rewrites[key], accepted: false }]));
      setRewrites((current) => ({
        request,
        note: rewriteNote(response.error, Object.keys(made).length, response.rejected),
        byKey: { ...current.byKey, ...made },
      }));
    } catch (caught) {
      setRewrites((current) => ({ ...current, note: caught instanceof Error ? caught.message : 'Could not rewrite the questions.' }));
    } finally {
      setRewriting(false);
    }
  }

  function setRewrite(key: string, next: Rewrite | null) {
    setRewrites((current) => {
      const byKey = { ...current.byKey };
      if (next) byKey[key] = next; else delete byKey[key];
      return { ...current, note: '', byKey };
    });
  }

  function addQuestion() {
    const key = `custom-${Date.now()}`;
    setCustomQuestions((current) => [...current, { key, text: '', why: '', suggested_default: '', priority: 2 }]);
    window.setTimeout(() => document.getElementById(`question-${key}`)?.focus(), 0);
  }

  function deleteQuestion(key: string) {
    if (key.startsWith('custom-')) setCustomQuestions((current) => current.filter((question) => question.key !== key));
    else setDeletedKeys((current) => [...current, key]);
    setNotice('Question deleted.');
  }

  function confirmQuestion(question: ClientQuestion) {
    if (!result) return;
    const note = (questionNotes[question.key] || '').trim();
    if (!question.text.trim()) {
      setNotice('Write the question before marking it confirmed.');
      return;
    }
    if (!note) {
      setNotice('Add a short note explaining how the client confirmed this.');
      return;
    }

    const confirmed = {
      status: 'Confirmed' as Status,
      flags: [],
      questions: [],
      group_id: null,
      team_note: note,
      edited: true,
      reason: 'A human reviewer recorded that the client confirmed this point.',
    };
    // A decision recorded from the question itself, with no client quote attached.
    const decision = {
      ...confirmed,
      label: `Clarified: ${question.text.trim()}`,
      kind: 'decision' as const,
      polarity: 'required' as const,
      quote: null,
      start: null,
      end: null,
      source: 'Client confirmation note',
      suggested_reading: null,
      condition: null,
    };

    if (isCustom(question)) {
      replaceItems([...result.items, { ...decision, id: question.key, key: null }]);
      setCustomQuestions((current) => current.filter((entry) => entry.key !== question.key));
    } else {
      const targets = result.items.filter((item) => item.status !== 'Confirmed' && item.questions.some((entry) => entry.key === question.key));
      if (!targets.length) return;
      const groupId = targets.find((item) => item.group_id)?.group_id;
      if (groupId) {
        // Conflicting values: don't guess which quote won. Keep one entry and let the note say.
        const keep = targets[0];
        replaceItems(result.items
          .filter((item) => item.id === keep.id || item.group_id !== groupId)
          .map((item) => item.id === keep.id ? { ...item, ...decision } : item));
      } else {
        const ids = new Set(targets.map((item) => item.id));
        replaceItems(result.items.map((item) => ids.has(item.id) ? {
          ...item,
          ...confirmed,
          kind: item.kind === 'missing' || item.kind === 'vague' ? 'decision' as const : item.kind,
          polarity: item.polarity === 'undecided' ? 'required' as const : item.polarity,
          source: item.quote ? item.source : 'Client confirmation note',
          label: item.label.replace(/^Vague: /, 'Clarified: '),
        } : item));
      }
    }
    setNotice('Client confirmation recorded. The brief now includes it.');
  }

  async function copyCurrent() {
    if (!currentMarkdown) return;
    await copyText(currentMarkdown);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  }

  async function applyClientReply() {
    const reply = answersFromReply(replyText).trim();
    if (!result || !reply) {
      setNotice('Paste the client’s reply before applying it.');
      return;
    }
    setReplyLoading(true);
    setNotice('');
    try {
      const response = await applyReply(result.original_text, result.project_type, result.items, reply);
      setResult((current) => current ? {
        ...current,
        items: response.items,
        questions: response.questions,
        score: response.after_score,
      } : current);
      if (!briefEdited) setBriefDraft(briefFromItems(response.items));
      if (!checklistEdited) setChecklistDraft(checklistFromItems(response.items));
      setReplyResult(response);
      setAiReply({
        request: result.original_text,
        note: aiReplyNote(response.ai_status, response.ai_error, response.ai_suggestions.length, response.ai_rejected),
        drafts: response.ai_suggestions,
      });
      setNotice(response.message);
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : 'Could not apply the client reply.');
    } finally {
      setReplyLoading(false);
    }
  }

  const liveDrafts = result && aiReply && aiReply.request === result.original_text
    ? aiReply.drafts.filter((draft) => draftTarget(result.items, draft)) : [];

  function dropDraft(draft: ReplySuggestion) {
    setAiReply((current) => current ? { ...current, note: '', drafts: current.drafts.filter((other) => other.question_id !== draft.question_id) } : current);
  }

  function recordDraft(draft: ReplySuggestion, edited?: { answer: string; polarity: Polarity }) {
    if (!result) return;
    replaceItems(applySuggestion(result.items, draft, edited));
    dropDraft(draft);
    setNotice('Answer recorded from the client’s reply.');
  }

  function clearAll() {
    setRequestText('');
    setReplyText('');
    setResult(null);
    setReplyResult(null);
    setAiReply(null);
    setRewrites({ request: '', note: '', byKey: {} });
    setBriefDraft('');
    setChecklistDraft('');
    setBriefEdited(false);
    setChecklistEdited(false);
    setNoteDrafts({});
    setCustomQuestions([]);
    setDeletedKeys([]);
    setQuestionNotes({});
    setError('');
    setNotice('');
    setActiveTab('brief');
    setStage('request');
  }

  function goToStage(next: Stage) {
    setStage(next);
    setNotice('');
    const workspace = document.getElementById('app');
    if (workspace && workspace.getBoundingClientRect().top < 0) workspace.scrollIntoView({ block: 'start' });
  }

  function insertExample(value: string) {
    setRequestText(value);
    void runAnalysis(value);
  }

  function copyQuestion(question: ClientQuestion) {
    void copyText(question.text);
    setNotice('Question copied.');
  }

  function downloadCurrent() {
    if (!result || !currentMarkdown) return;
    downloadFile(`briefready-${activeTab}.md`, currentMarkdown);
  }

  function downloadClientPage() {
    if (!writtenQuestions.length) return;
    downloadFile('briefready-client-questions.html', makeClientPage(writtenQuestions), 'text/html;charset=utf-8');
  }

  const highlightedSegments = useMemo(() => {
    if (!result) return [];
    // The server counts characters like Python does (an emoji is 1), so split the same way.
    const chars = Array.from(result.original_text);
    const cut = (from: number, to?: number) => chars.slice(from, to).join('');
    const spans = result.items
      .filter((item) => item.quote && item.start != null && item.end != null && item.start >= 0 && item.end <= chars.length)
      .sort((a, b) => (a.start ?? 0) - (b.start ?? 0) || (a.end ?? 0) - (b.end ?? 0));
    const segments: Array<{ text: string; item?: EvidenceItem }> = [];
    let cursor = 0;
    spans.forEach((item) => {
      const start = item.start as number;
      const end = item.end as number;
      if (start < cursor || end <= start) return;
      if (start > cursor) segments.push({ text: cut(cursor, start) });
      segments.push({ text: cut(start, end), item });
      cursor = end;
    });
    if (cursor < chars.length) segments.push({ text: cut(cursor) });
    return segments;
  }, [result]);

  const statusCounts: Record<Status, number> = {
    Confirmed: result ? result.items.filter((item) => item.status === 'Confirmed').length : 0,
    Unclear: result ? result.items.filter((item) => item.status === 'Unclear').length : 0,
    Missing: result ? result.items.filter((item) => item.status === 'Missing').length : 0,
  };
  const openItems = result ? result.items.filter((item) => item.status !== 'Confirmed').length : 0;
  const highPriority = questions.filter((question) => question.priority === 3).length;
  const locked = !result;
  const stages: StageEntry[] = [
    { id: 'request', label: 'Request', status: result ? 'Analyzed' : 'Not analyzed yet', done: !locked },
    { id: 'review', label: 'Review', status: locked ? 'Analyze first' : `${openItems} not confirmed`, count: openItems, locked, done: !locked && !openItems },
    { id: 'questions', label: 'Questions', status: locked ? 'Analyze first' : `${questions.length} to ask or review`, count: questions.length, locked, done: !locked && !questions.length },
    { id: 'brief', label: 'Brief', status: locked ? 'Analyze first' : 'Ready to check', locked },
    { id: 'share', label: 'Share', status: locked ? 'Nothing to share yet' : 'Copy or send' },
  ];
  const nextStep: NextStep | null = !result ? null : questions.length ? {
    title: `Answer ${questions.length} open question${questions.length === 1 ? '' : 's'}`,
    detail: `${highPriority} marked high priority.`,
    action: 'Start answering',
    stage: 'questions',
  } : {
    title: 'Check the brief',
    detail: 'No open questions remain.',
    action: 'Open brief',
    stage: 'brief',
  };

  return (
    <div className="app-shell">
      <nav className={`top-nav${overHero ? ' over-hero' : ''}${navMenuOpen ? ' is-menu-open' : ''}`}>
        <a className="wordmark" href="#top" aria-label="BriefReady home" onClick={() => setNavMenuOpen(false)}>BriefReady</a>
        <button
          className="menu-toggle"
          type="button"
          aria-label={navMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={navMenuOpen}
          aria-controls="primary-navigation"
          onClick={() => setNavMenuOpen((open) => !open)}
        >
          <span />
          <span />
          <span />
        </button>
        <div className="nav-right" id="primary-navigation">
          <a className="nav-link" href="#how" onClick={() => setNavMenuOpen(false)}>How it works</a>
          <button
            className="nav-link feature-nav-button"
            type="button"
            aria-haspopup="dialog"
            aria-controls="feature-dialog"
            onClick={() => {
              setShowFeatures(true);
              setNavMenuOpen(false);
            }}
          >
            All Features
          </button>
          <a className="utility-button" href="#app" onClick={() => setNavMenuOpen(false)}>Try it</a>
        </div>
      </nav>

      <header className="hero-track" id="top">
        <div className="hero">
          <HeroBackground />
          <div className="hero-inner">
            <div className="hero-copy">
              <h1 className="split"><SplitWords text="Turn a" /> <span className="w"><span><mark className="hero-mark">vague</mark></span></span> <SplitWords text="client request into a brief you can check." /></h1>
              <p className="hero-lede">Paste what the client wrote. Every point comes back as Confirmed, Unclear or Missing, with their own words beside it. Anything doubtful waits for a person to decide.</p>
              <div className="hero-actions">
                <a className="primary-button" href="#app">Paste a request</a>
                <a className="text-link" href="#how">How the checks work</a>
              </div>
            </div>
          </div>
          <ScrollCue to={() => document.getElementById('app')} />
        </div>
      </header>

      <main className="main-container">
        <div className="workspace" id="app">
          <StageNav stages={stages} active={stage} next={nextStep} onSelect={goToStage} />
          <div className="stage-panel">
            {stage === 'request' && (
              <>
                {result && (
                  <div className="analyzed-banner">
                    <p>This request was analyzed. Analyzing again replaces the items, questions and drafts.</p>
                    <button type="button" onClick={() => goToStage('review')}>Back to Review</button>
                  </div>
                )}
        <section className="card input-card">
          <div className="section-heading-row">
            <div>
              <h2 className="split"><SplitWords text="Paste one project request" /></h2>
              <p className="muted">English or mixed Hinglish, up to 4,000 characters. No account needed.</p>
            </div>
          </div>
          <label className="sr-only" htmlFor="request-text">Project request</label>
          <textarea
            id="request-text"
            className="request-input"
            maxLength={4000}
            value={requestText}
            onChange={(event) => setRequestText(event.target.value)}
            placeholder="e.g. Build a modern website quickly."
          />
          <div className="input-actions">
            <button className="primary-button" type="button" disabled={loading} onClick={() => void runAnalysis()}>
              {loading && <LoaderCircle size={14} strokeWidth={1.5} className="spin" />}
              {loading ? 'Analyzing…' : 'Analyze request'}
            </button>
            <label className="project-type-label" htmlFor="project-type">Project type
              <select id="project-type" value={projectType} onChange={(event) => setProjectType(event.target.value as ProjectType)}>
                <option value="auto">Auto-detect</option>
                <option value="website">Website</option>
                <option value="app">App</option>
                <option value="design">Design</option>
                <option value="content">Content</option>
              </select>
            </label>
            <span className="muted try-label">Try:</span>
            {EXAMPLES.map((example) => (
              <button className="example-button" key={example.label} type="button" disabled={loading} onClick={() => insertExample(example.value)}>{example.label}</button>
            ))}
            <button className="clear-button" type="button" onClick={clearAll}>Clear all</button>
          </div>
          <span className="character-count">{requestText.length} / 4000</span>
          {error && <div className="alert alert-error" role="alert">{error}</div>}
          {notice && !result && <div className="alert alert-info" role="status">{notice}</div>}
        </section>
              </>
            )}

            {result && notice && stage !== 'request' && <div className="alert alert-info review-notice" role="status">{notice}</div>}

            {result && stage === 'review' && (
              <div className="review-scope">
            <section className="card score-card" aria-label="Clarity and scope risk">
              <div className="score-heading">
                <div><h2>Clarity and scope risk</h2></div>
                <div className="score-meta">
                  <span className={`risk-pill risk-${result.score.risk.toLowerCase()}`}>{result.score.risk} risk to start</span>
                  <span className="muted project-type-tag">{result.project_type} request</span>
                </div>
              </div>
              <div className="progress-track" role="img" aria-label={`${statusCounts.Confirmed} confirmed, ${statusCounts.Unclear} unclear and ${statusCounts.Missing} missing, out of ${result.items.length} items`}>
                {(['Confirmed', 'Unclear', 'Missing'] as const).map((status) => statusCounts[status] > 0 && (
                  <span key={status} className={`seg-${status.toLowerCase()}`} style={{ width: `${(statusCounts[status] / result.items.length) * 100}%` }} title={`${status}: ${statusCounts[status]}`} />
                ))}
              </div>
              <div className="progress-legend" aria-hidden="true">
                {(['Confirmed', 'Unclear', 'Missing'] as const).map((status) => (
                  <span key={status}><i className={`seg-${status.toLowerCase()}`} />{status} {result.items.length ? Math.round((statusCounts[status] / result.items.length) * 100) : 0}%</span>
                ))}
              </div>
              <div className="score-grid">
                <div><strong><CountUp value={result.score.confirmed} /> of {result.score.total}</strong><span>Clear</span></div>
                <div><strong><CountUp value={result.score.vague_terms} /></strong><span>Vague terms</span></div>
                <div><strong><CountUp value={result.score.conflicts} /></strong><span>Conflicts</span></div>
                <div><strong><CountUp value={result.score.flagged} /></strong><span>Flagged for review</span></div>
                <div><strong><CountUp value={result.score.undecided} /></strong><span>Undecided items</span></div>
              </div>
              <p className="gate-row">Checked in three passes: {result.quote_gate.replace(/\.$/, '')}, then interpretation, then the {result.project_type} checklist.</p>
              {result.notice && <p className="engine-notice">{result.notice}</p>}
            </section>
              <section className="card pane-card original-pane">
                <div className="pane-heading">
                  <div><h3>Original request</h3></div>
                  <span className="pane-count">{result.original_text.length} chars</span>
                </div>
                <div className="original-copy" aria-label="Original request with evidence highlights">
                  {highlightedSegments.map((segment, index) => segment.item ? (
                    <mark
                      key={`${segment.item.id}-${index}`}
                      className={segment.item.status === 'Confirmed' ? 'highlight-confirmed' : 'highlight-unclear'}
                      title={`${segment.item.label}: ${segment.item.status}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => segment.item && setFocusItem({ id: segment.item.id, tick: Date.now() })}
                      onKeyDown={(event) => {
                        if ((event.key === 'Enter' || event.key === ' ') && segment.item) setFocusItem({ id: segment.item.id, tick: Date.now() });
                      }}
                    >{segment.text}</mark>
                  ) : <span key={`text-${index}`}>{segment.text}</span>)}
                </div>
                <div className="highlight-legend">
                  <span><i className="legend-confirmed" /> Confirmed</span>
                  <span><i className="legend-unclear" /> Unclear</span>
                </div>
                <p className="pane-footnote">Select a highlighted quote to jump to its item. Solid green underline = Confirmed; dashed blue underline = Unclear.</p>
              </section>
              <section className="card pane-card items-pane">
                <div className="pane-heading">
                  <div><h3>Requirements</h3></div>
                </div>
                <RequirementsReview
                  items={result.items}
                  noteDrafts={noteDrafts}
                  focus={focusItem}
                  onNoteDraftChange={(id, value) => setNoteDrafts((current) => ({ ...current, [id]: value }))}
                  onSaveEdit={saveItemEdit}
                  onDelete={deleteItem}
                  onAdd={addRequirement}
                  onAcceptReading={acceptSuggestedReading}
                  onUseConflictValue={useConflictValue}
                  onConfirmWithNote={confirmWithNote}
                  vagueOptions={vagueOptions}
                  onEditQuestion={editQuestion}
                />
              </section>
              </div>
            )}

            {result && stage === 'questions' && (
              <>
                <section className="card pane-card">
                  <div className="pane-heading"><h3>Questions for the client</h3><span className="pane-count">{questions.length} open</span></div>
                  <div className="question-toolbar">
                    <button className="mini-action" type="button" disabled={!writtenQuestions.length} onClick={() => setChannel('email')}><Mail size={14} strokeWidth={1.5} /> Email</button>
                    <button className="mini-action" type="button" disabled={!writtenQuestions.length} onClick={() => setChannel('whatsapp')}><MessageCircle size={14} strokeWidth={1.5} /> WhatsApp</button>
                    <button className="mini-action" type="button" disabled={!writtenQuestions.length} onClick={downloadClientPage}>Download client page (.html)</button>
                    <button className="mini-action" type="button" disabled={rewriting || !writtenQuestions.length} onClick={() => void rewriteWithAi()}>{rewriting ? 'Rewriting…' : 'Rewrite with AI'}</button>
                    {questions.length > 0 && EXAMPLES.some((example) => example.value.trim() === result.original_text.trim()) && (
                      <button className="mini-action" type="button" onClick={() => {
                        const done = resolveDemo(result);
                        setResult(done);
                        setCustomQuestions([]);
                        setDeletedKeys([]);
                        setBriefDraft(briefFromItems(done.items));
                        setChecklistDraft(checklistFromItems(done.items));
                        setBriefEdited(false);
                        setChecklistEdited(false);
                      }}>Fill demo answers</button>
                    )}
                  </div>
                  <p className="muted" role="status">{rewrites.request === result.original_text ? rewrites.note : ''}</p>
                  <div className="question-list">
                    {questions.map((question, index) => (
                      <article className="question-card" key={question.key}>
                        <div className="question-meta">
                          {isCustom(question) && <span className="neutral-badge">Added by you</span>}
                          <Select
                            variant="pill"
                            className={`priority-select priority-${question.priority}`}
                            label={`Priority for question ${index + 1}`}
                            value={question.priority}
                            onChange={(priority) => setQuestionPriority(question.key, priority)}
                            options={[
                              { value: 3, label: 'High priority', tone: 'high' },
                              { value: 2, label: 'Medium priority', tone: 'medium' },
                              { value: 1, label: 'Low priority', tone: 'low' },
                            ]}
                          />
                          <span className="question-index">Question {index + 1}</span>
                          <button className="icon-button push-right" type="button" aria-label={`Copy question ${index + 1}`} onClick={() => copyQuestion(question)}><Copy size={14} strokeWidth={1.5} /></button>
                          <button className="icon-button" type="button" aria-label={`Delete question ${index + 1}`} onClick={() => setPendingDelete(question)}><Trash2 size={14} strokeWidth={1.5} /></button>
                        </div>
                        <label className="sr-only" htmlFor={`question-${question.key}`}>Edit question</label>
                        <input id={`question-${question.key}`} className="question-input" placeholder="Type your question" value={question.text} onChange={(event) => editQuestion(question.key, event.target.value)} />
                        {rewrites.request === result.original_text && rewrites.byKey[question.key] && (
                          <QuestionRewrite
                            value={rewrites.byKey[question.key]}
                            current={question.text}
                            onUse={(text) => { editQuestion(question.key, text); setRewrite(question.key, { ...rewrites.byKey[question.key], accepted: true }); }}
                            onEdit={() => document.getElementById(`question-${question.key}`)?.focus()}
                            onDismiss={() => setRewrite(question.key, null)}
                          />
                        )}
                        {question.why && <p><strong>Why it matters:</strong> {question.why}</p>}
                        {question.suggested_default && <p><strong>Suggested default</strong> <span className="not-a-fact">(a suggestion, not a fact)</span>: {question.suggested_default}</p>}
                        <form className="note-confirm-row question-confirm" onSubmit={(event) => { event.preventDefault(); confirmQuestion(question); }}>
                          <input
                            aria-label={`Client confirmation note for question ${index + 1}`}
                            placeholder="Note: client confirmed…"
                            value={questionNotes[question.key] || ''}
                            onChange={(event) => setQuestionNotes((current) => ({ ...current, [question.key]: event.target.value }))}
                          />
                          <button className="mini-action" type="submit">Client confirmed</button>
                        </form>
                      </article>
                    ))}
                    {!questions.length && <div className="no-questions"><strong>No open questions</strong><span>Add one if you still need something from the client.</span></div>}
                  </div>
                  <button className="mini-action add-question" type="button" onClick={addQuestion}><Plus size={14} strokeWidth={1.5} /> Add question</button>
                  {pendingDelete && (
                    <ConfirmDialog
                      title="Delete this question?"
                      detail={pendingDelete.text.trim() || 'Untitled question'}
                      confirmLabel="Delete question"
                      onCancel={() => setPendingDelete(null)}
                      onConfirm={() => { deleteQuestion(pendingDelete.key); setPendingDelete(null); }}
                    />
                  )}
                  {channel && <MessageDialog channel={channel} brief={briefDraft} checklist={checklistDraft} questions={questionsMarkdown(writtenQuestions)} onCopy={copyText} onClose={() => setChannel(null)} />}
                </section>
            <section className="card answer-card" ref={replySectionRef}>
              <div className="answer-heading">
                <div><h2>Answer-back loop</h2><p className="muted">Paste the client’s reply. Answers are matched to open questions, checked again, and added with the reply as the source. AI matches wait as drafts for you to review.</p></div>
              </div>
              <label className="sr-only" htmlFor="client-reply">Client reply</label>
              <textarea id="client-reply" className="reply-input" value={replyText} onChange={(event) => setReplyText(event.target.value)} placeholder="Paste the client's response here…" />
              <div className="reply-actions">
                <button className="primary-button" type="button" disabled={replyLoading || !replyText.trim() || answersFromReply(replyText).length > 3000} onClick={() => void applyClientReply()}>
                  {replyLoading && <LoaderCircle size={14} strokeWidth={1.5} className="spin" />}
                  {replyLoading ? 'Applying…' : 'Apply client reply'}
                </button>
                <button className="secondary-button small-secondary" type="button" onClick={() => setReplyText('Launch on 15 December. Customers will pay by UPI or cash on delivery. About 40 products, 5 pages, I will send the content and photos. Budget ₹40,000, 2 rounds of revisions.')}>Insert sample reply</button>
                <span className="character-count">{answersFromReply(replyText).length} / 3000</span>
              </div>

              <ReplySuggestions
                note={aiReply && aiReply.request === result.original_text ? aiReply.note : ''}
                drafts={liveDrafts}
                onAccept={(draft) => recordDraft(draft)}
                onRecord={(draft, answer, polarity) => recordDraft(draft, { answer, polarity })}
                onDismiss={dropDraft}
              />

              {replyResult && (
                <div className="before-after">
                  <h3>Before and after</h3>
                  <p className="muted">Clear: {replyResult.before_score.confirmed} of {replyResult.before_score.total} → {replyResult.after_score.confirmed} of {replyResult.after_score.total}. Undecided: {replyResult.before_score.undecided} → {replyResult.after_score.undecided}.</p>
                  <div className="table-scroll"><table>
                    <thead><tr><th>Item (old → new value)</th><th>Before</th><th>After</th></tr></thead>
                    <tbody>{replyResult.changes.length ? replyResult.changes.map((change) => <tr key={`${change.item_id}-${change.label}`}><td>{change.label}<br /><small>{change.previous_value ?? '—'} → {change.new_value ?? '—'}</small></td><td>{change.before}</td><td>{change.after}</td></tr>) : <tr><td colSpan={3}>{liveDrafts.length ? 'The rules matched nothing. Review the AI drafts above.' : 'No open question matched this reply.'}</td></tr>}</tbody>
                  </table></div>
                </div>
              )}
            </section>
              </>
            )}

            {result && stage === 'brief' && (
              <>
                <section className={`card pane-card output-pane brief-pane${showProposal ? ' proposal-open' : ''}`}>
                  <div className="tabs" role="tablist" aria-label="Generated outputs">
                    <button type="button" role="tab" aria-selected={!showProposal && activeTab === 'brief'} onClick={() => { setShowProposal(false); setActiveTab('brief'); }}>Brief</button>
                    <button type="button" role="tab" aria-selected={!showProposal && activeTab === 'list'} onClick={() => { setShowProposal(false); setActiveTab('list'); }}>Checklist</button>
                    <button type="button" role="tab" aria-selected={showProposal} onClick={() => setShowProposal(true)}>Proposal</button>
                  </div>
                  {!showProposal && (<>
                  {activeTab === 'list' && checklistEdited && (
                    <p className="team-note" role="status">You edited this by hand, so newer item changes are not included. Use “Reset to generated” to include them.</p>
                  )}
                  <div className="output-actions">
                    <button className="mini-action" type="button" onClick={() => void copyCurrent()}>{copied ? 'Copied' : 'Copy'}</button>
                    <button className="mini-action" type="button" onClick={downloadCurrent}>Download .md</button>
                    <div className="view-toggle push-right" role="group" aria-label="Editor view">
                      <button type="button" aria-pressed={outputView === 'form'} onClick={() => setOutputView('form')}><PencilLine size={14} strokeWidth={1.75} /> Form</button>
                      <button type="button" aria-pressed={outputView === 'source'} onClick={() => setOutputView('source')}><Code size={14} strokeWidth={1.75} /> Source</button>
                    </div>
                  </div>

                  {!showProposal && activeTab === 'brief' && (
                    <div className="output-content">
                      <div className="output-intro"><strong>One section per feature and question</strong><span>Answers update the matching section. Your other edits are kept.</span></div>
                      <BriefEditor kind="brief" view={outputView} value={briefDraft} onChange={(value) => { brief.edit(value); setBriefEdited(true); }} />
                      <button className="mini-action add-section" type="button" onClick={() => { brief.addSection(); setBriefEdited(true); }}><Plus size={14} strokeWidth={1.5} /> Add section</button>
                      {briefEdited && <button className="reset-draft" type="button" onClick={() => { brief.reset(); setBriefEdited(false); }}>Reset to generated</button>}
                    </div>
                  )}

                  {activeTab === 'list' && (
                    <div className="output-content">
                      <BriefEditor kind="checklist" view={outputView} value={checklistDraft} onChange={(value) => { setChecklistDraft(value); setChecklistEdited(true); }} />
                      {checklistEdited && <button className="reset-draft" type="button" onClick={() => { setChecklistDraft(checklistFromItems(result.items)); setChecklistEdited(false); }}>Reset to generated</button>}
                    </div>
                  )}
                  </>)}
                  <div hidden={!showProposal}>
                    <ProposalPanel key={result.original_text} result={{ ...result, questions: writtenQuestions }} />
                  </div>
                </section>

                {!showProposal && activeTab === 'brief' && <Provenance items={result.items} />}
              </>
            )}

            {stage === 'share' && (
              <SharePanel
                items={result?.items ?? null}
                projectType={result?.project_type}
                questions={writtenQuestions}
                briefEdited={briefEdited}
                checklistEdited={checklistEdited}
                briefDraft={briefDraft}
                checklistDraft={checklistDraft}
                request={requestText}
                onRestore={(text) => { setRequestText(text); setStage('request'); }}
                onReview={() => goToStage('review')}
                onDownloadClientPage={downloadClientPage}
              />
            )}
          </div>
        </div>

        <section id="how" className="how-section">
          <HowItWorks />
          <EvidenceGuide />
        </section>
      </main>

      <SiteFooter />
      {showFeatures && <FeatureDialog onClose={() => setShowFeatures(false)} />}
    </div>
  );
}

export default App