import { inr, type Pay } from './proposal';

export type Lang = 'en' | 'hi';

export interface Settings {
  business: string; contact: string; gstin: string; payTo: string;
  rate: string; capacity: string; review: string; buffer: string; tax: string; factor: string;
  contingency: string; showContingency: boolean; autoCal: boolean;
  revisions: string; extraRate: string; validity: string; warranty: string;
  pay: Pay[]; responsibilities: string; done: string; ownership: string;
}
export interface Project { client: string; start: string; budget: string; approved: boolean; lang: Lang; status: Record<string, 'Confirmed' | 'Needs review' | 'Excluded' | 'Optional' | 'Unconfirmed'> }
export const EMPTY_PROJECT: Project = { client: '', start: '', budget: '', approved: false, lang: 'en', status: {} };

const TERMS = {
  responsibilities: {
    en: 'The client provides text, images, logo and product details on time and replies to review requests within 3 working days. Each day of delay moves the delivery date by one day.',
    hi: 'Client text, images, logo aur product details time par dega aur review requests ka 3 working days me reply dega. Har din ki deri se delivery date utni hi aage jayegi.',
  },
  done: {
    en: 'Every included item works as described, has been tested on current Chrome, Safari and Android or iOS browsers, and has been approved by the client. No reply within 5 working days of the delivery message counts as approval.',
    hi: 'Shaamil har item description ke hisaab se kaam kare, current Chrome, Safari aur Android ya iOS browsers par test ho chuka ho, aur client approve kar de. Delivery message ke 5 working days tak reply na aaye to approval maana jayega.',
  },
  ownership: {
    en: 'Ownership of the final work passes to the client when the last payment is received. Until then the developer keeps all rights.',
    hi: 'Final kaam ki ownership aakhri payment milne par client ko mil jayegi. Tab tak saare rights developer ke paas rahenge.',
  },
};
export const DEFAULT_TERMS = { responsibilities: TERMS.responsibilities.en, done: TERMS.done.en, ownership: TERMS.ownership.en };

export const EMPTY: Settings = {
  business: '', contact: '', gstin: '', payTo: '',
  rate: '', capacity: '30', review: '0.5', buffer: '15', tax: '0', factor: '1',
  contingency: '', showContingency: true, autoCal: false,
  revisions: '2', extraRate: '', validity: '14', warranty: '30',
  pay: [{ name: 'On signing', pct: 40 }, { name: 'On design approval', pct: 30 }, { name: 'On launch', pct: 30 }],
  ...DEFAULT_TERMS,
};

const T = {
  en: {
    title: (final: boolean, b: string) => `${final ? 'Proposal' : 'Preliminary proposal'} from ${b}`,
    draft: 'Draft only. Open items may change this price.',
    forClient: 'Prepared for', date: 'Date', validUntil: 'Valid until', ref: 'Reference',
    details: 'Confirmed details', included: 'What is included', wrote: 'Client wrote', optional: 'Optional extras (not in the price)',
    price: 'Price breakdown', cols: ['Item', 'Hours', 'Rate', 'Amount'], fixed: 'Fixed price', perHour: '/h',
    subtotal: (h: number) => `Subtotal (${h} h)`, contingency: (p: number) => `Contingency for open items (${p}%)`, gst: (p: number) => `GST (${p}%)`,
    rounding: 'Rounding', finalPrice: 'Final price', package: 'Package', payment: 'Payment schedule', due: 'due',
    timeline: 'Timeline', duration: (w: string, b: string, r: string, f: string) => `Estimated duration: ${w} weeks (${b} build, ${r} client review, ${f} buffer).`,
    starts: 'Start', delivery: 'Delivery',
    decisions: 'Needs your decision (the price may change)', questions: 'Questions to confirm',
    changes: 'Revisions and changes', revisions: (n: string, rate: string) => `Includes ${n} rounds of revisions on the agreed scope. Further changes are charged at ${rate} per hour.`,
    responsibilities: 'Client responsibilities', done: 'Definition of done', support: 'After launch', warranty: (d: string) => `Bugs in the agreed scope are fixed free of charge for ${d} days after launch.`,
    ownership: 'Ownership', notIncluded: 'Not included', excludedAtRequest: 'Left out at your request',
    standard: ['Hosting, domain, licences and paid plugins (third-party fees), unless listed above.', 'Ongoing maintenance and support after the free bug-fix window, quoted separately.', 'Work not listed in this proposal. Changes are quoted as change orders.'],
    aiSummary: 'Scope summary', aiNote: 'Summary and related notes drafted with AI and reviewed by the sender.',
    assumptions: 'Assumptions', assume: 'The price covers only the scope above. Your answers to the open questions may change it, and the quote will be updated if they do.',
    payDetails: 'Payment details', gstin: 'GSTIN', acceptance: 'Acceptance', accept: 'I accept the scope, price and terms in this proposal.', name: 'Name', signDate: 'Date',
  },
  hi: {
    title: (final: boolean, b: string) => `${b} ki taraf se ${final ? 'Proposal' : 'Preliminary proposal'}`,
    draft: 'Sirf draft hai. Open items se price badal sakta hai.',
    forClient: 'Kiske liye', date: 'Tareekh', validUntil: 'Valid till', ref: 'Reference',
    details: 'Confirmed details', included: 'Isme kya shaamil hai', wrote: 'Client ne likha', optional: 'Optional extras (price me shaamil nahi)',
    price: 'Price breakdown', cols: ['Item', 'Ghante', 'Rate', 'Amount'], fixed: 'Fixed price', perHour: '/ghanta',
    subtotal: (h: number) => `Subtotal (${h} ghante)`, contingency: (p: number) => `Open items ke liye contingency (${p}%)`, gst: (p: number) => `GST (${p}%)`,
    rounding: 'Rounding', finalPrice: 'Final price', package: 'Package', payment: 'Payment schedule', due: 'due',
    timeline: 'Timeline', duration: (w: string, b: string, r: string, f: string) => `Andaza: ${w} hafte (${b} build, ${r} client review, ${f} buffer).`,
    starts: 'Shuruaat', delivery: 'Delivery',
    decisions: 'Aapke faisle ki zarurat (price badal sakta hai)', questions: 'Confirm karne wale sawal',
    changes: 'Revisions aur changes', revisions: (n: string, rate: string) => `Agreed scope par ${n} round ki revisions shaamil hain. Uske baad ke changes ${rate} per ghante ke hisaab se charge honge.`,
    responsibilities: 'Client ki zimmedari', done: 'Kaam kab poora maana jayega', support: 'Launch ke baad', warranty: (d: string) => `Launch ke ${d} din tak agreed scope ke bugs free me fix honge.`,
    ownership: 'Ownership', notIncluded: 'Shaamil nahi', excludedAtRequest: 'Aapki request par hata diya gaya',
    standard: ['Hosting, domain, licences aur paid plugins (third-party fees), jab tak upar na likhe ho.', 'Free bug-fix window ke baad ka maintenance aur support, alag se quote hoga.', 'Is proposal me na likha hua kaam. Changes ko change order ki tarah quote kiya jayega.'],
    aiSummary: 'Scope summary', aiNote: 'Summary aur notes AI se draft hue hain aur bhejne wale ne check kiye hain.',
    assumptions: 'Assumptions', assume: 'Price sirf upar likhe scope ka hai. Open sawalon ke aapke jawab se price badal sakta hai, aur tab quote update hoga.',
    payDetails: 'Payment details', gstin: 'GSTIN', acceptance: 'Acceptance', accept: 'Main is proposal ka scope, price aur terms accept karta/karti hoon.', name: 'Naam', signDate: 'Tareekh',
  },
};

const HI_QUESTIONS: [RegExp, string][] = [
  [/budget|price range|afford|cost/i, 'Is project ke liye aapka maximum budget kitna hai?'],
  [/deadline|timeline|by when|launch date/i, 'Aapko ye kis exact date tak chahiye?'],
  [/domain|hosting/i, 'Kya aapke paas domain aur hosting hai, ya hum set up karein?'],
  [/content|photos|images/i, 'Product photos aur text aap denge, ya aapko madad chahiye?'],
  [/payment|\bpay\b|razorpay|upi/i, 'Customers payment kaise karenge (COD, UPI, bank transfer ya WhatsApp order)?'],
  [/admin|manage/i, 'Orders aur products ko kaun manage karega?'],
];
export const translateQuestion = (text: string, lang: Lang) => (lang === 'hi' ? HI_QUESTIONS.find(([re]) => re.test(text))?.[1] ?? text : text);

export interface DocLine { name: string; hours: number; fixed: boolean; amount: number }
export interface DocInput {
  lang: Lang; final: boolean; s: Settings; p: Project; tierName: string | null; today: Date;
  rate: number; lines: DocLine[]; lineSum: number; contingency: { pct: number; amount: number; show: boolean };
  hours: number; exact: number; total: number;
  weeks: { build: number; review: number; buffer: number; total: number };
  payments: { name: string; pct: number; amount: number; due: Date | null }[];
  start: Date | null; end: Date | null;
  included: { name: string; evidence: string | null }[];
  optional: { name: string; hours: number; amount: number }[];
  excluded: { name: string; evidence: string | null }[];
  decisions: { name: string; impact: string }[];
  questions: { text: string; impact: string }[];
  details: [string, string][];
  /** AI wording the sender has accepted. */
  ai?: { summary: string; assumptions: string[]; exclusions: string[] } | null;
}

const cell = (t: string) => t.replace(/\|/g, '\\|').replace(/\n/g, ' ');
const day = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const bullets = (items: string[]) => items.map((i) => `- ${i.replace(/\n/g, ' ')}`).join('\n');
const clause = (value: string, key: keyof typeof TERMS, lang: Lang) => (value.trim() === TERMS[key].en ? TERMS[key][lang] : value);

export const validUntil = (today: Date, days: string) => { const d = new Date(today); d.setDate(d.getDate() + (+days || 0)); return d; };

/** Client-facing proposal. Never shows ranges, hours ranges or task detail; see buildInternal for those. */
export function buildDoc(i: DocInput): string {
  const t = T[i.lang], { s, p } = i;
  const extra = s.extraRate.trim() ? +s.extraRate : i.rate;
  const taxBase = i.lineSum + (i.contingency.show ? i.contingency.amount : 0);
  const meta = [
    p.client.trim() && `${t.forClient}: ${p.client.trim()}`, `${t.date}: ${day(i.today)}`,
    +s.validity > 0 && `${t.validUntil}: ${day(validUntil(i.today, s.validity))}`,
  ].filter(Boolean) as string[];
  const parts = [
    `# ${t.title(i.final, s.business)}`,
    bullets(meta),
    ...(i.final ? [] : [t.draft]),
    ...(i.ai ? [`## ${t.aiSummary}`, `${i.ai.summary}\n\n${t.aiNote}`] : []),
    ...(i.details.length ? [`## ${t.details}`, bullets(i.details.map(([k, v]) => `${k}: ${v}`))] : []),
    ...(i.included.length ? [`## ${t.included}`, bullets(i.included.map((m) => (m.evidence ? `${m.name} (${t.wrote}: “${m.evidence}”)` : m.name)))] : []),
    ...(i.optional.length ? [`## ${t.optional}`, bullets(i.optional.map((o) => `${o.name}: +${o.hours} h, +${inr(o.amount)}`))] : []),
    `## ${t.price}`,
    [`| ${t.cols.join(' | ')} |`, '|---|---|---|---|',
      ...i.lines.map((l) => `| ${cell(l.name)} | ${l.hours} | ${l.fixed ? t.fixed : `${inr(i.rate)}${t.perHour}`} | ${inr(l.amount)} |`)].join('\n'),
    [`| | ${t.cols[3]} |`, '|---|---|', `| ${t.subtotal(i.hours)} | ${inr(i.lineSum)} |`,
      ...(i.contingency.show ? [`| ${t.contingency(i.contingency.pct)} | ${inr(i.contingency.amount)} |`] : []),
      ...(+s.tax > 0 ? [`| ${t.gst(+s.tax)} | ${inr(i.exact - taxBase)} |`] : []),
      `| ${t.rounding} | ${i.total >= i.exact ? '+' : '−'}${inr(Math.abs(i.total - i.exact))} |`, `| ${t.finalPrice} | ${inr(i.total)} |`].join('\n'),
    ...(i.tierName ? [`${t.package}: ${i.tierName}`] : []),
    `## ${t.payment}`, bullets(i.payments.map((x) => `${x.name} (${x.pct}%): ${inr(x.amount)}${x.due ? `, ${t.due} ${day(x.due)}` : ''}`)),
    `## ${t.timeline}`,
    [t.duration(i.weeks.total.toFixed(1), i.weeks.build.toFixed(1), i.weeks.review.toFixed(1), i.weeks.buffer.toFixed(1)),
      ...(i.start && i.end ? [`${t.starts}: ${day(i.start)}. ${t.delivery}: ${day(i.end)}.`] : [])].join('\n'),
    ...(i.decisions.length ? [`## ${t.decisions}`, bullets(i.decisions.map((d) => `${d.name}${d.impact ? `: ${d.impact}` : ''}`))] : []),
    ...(i.questions.length ? [`## ${t.questions}`, bullets(i.questions.map((q) => `${translateQuestion(q.text, i.lang)}${q.impact ? ` (${q.impact})` : ''}`))] : []),
    `## ${t.changes}`, t.revisions(s.revisions || '0', `${inr(extra)}`),
    `## ${t.responsibilities}`, clause(s.responsibilities, 'responsibilities', i.lang),
    `## ${t.done}`, clause(s.done, 'done', i.lang),
    ...(+s.warranty > 0 ? [`## ${t.support}`, t.warranty(s.warranty)] : []),
    `## ${t.ownership}`, clause(s.ownership, 'ownership', i.lang),
    `## ${t.notIncluded}`, bullets([...i.excluded.map((e) => `${t.excludedAtRequest}: ${e.name}${e.evidence ? ` (“${e.evidence}”)` : ''}`), ...(i.ai?.exclusions ?? []), ...t.standard]),
    `## ${t.assumptions}`, t.assume,
    ...(i.ai?.assumptions.length ? [bullets(i.ai.assumptions)] : []),
    ...(s.payTo.trim() || s.gstin.trim() || s.contact.trim()
      ? [`## ${t.payDetails}`, bullets([s.contact.trim() && s.contact.trim(), s.gstin.trim() && `${t.gstin}: ${s.gstin.trim()}`, ...s.payTo.split('\n').map((x) => x.trim())].filter(Boolean) as string[])] : []),
    `## ${t.acceptance}`, t.accept, `${t.name}: ____________________`, `${t.signDate}: ____________________`,
  ];
  return parts.join('\n\n');
}

/** Adds the version reference the client quotes back when accepting. */
export const withRef = (doc: string, ref: string, lang: Lang) => `${doc}\n\n${T[lang].ref}: ${ref}`;

/** Developer-only view: ranges, tasks, contingency maths, effective rate and open items. Never sent to the client. */
export function buildInternal(i: DocInput & {
  range: [number, number]; hourRange: [number, number, number]; tasks: { name: string; tasks: [string, number, number, number][] }[];
  factor: number; budget: number; open: string[];
}): string {
  const effective = i.hours > 0 ? i.total / i.hours : 0;
  return [
    `# Internal breakdown: ${i.p.client.trim() || 'project'}`,
    'Do not send this to the client.',
    '## Numbers',
    bullets([
      `Hours: ${i.hourRange[0]} to ${i.hourRange[2]}, most likely ${i.hourRange[1]} (calibration ×${i.factor})`,
      `Price range before rounding: ${inr(i.range[0])} to ${inr(i.range[1])}`,
      `Contingency: ${i.contingency.pct}% (${inr(i.contingency.amount)}), ${i.contingency.show ? 'shown to client as its own line' : 'folded into each line price'}`,
      `Total: ${inr(i.total)} for ${i.hours} h, which works out to ${inr(effective)} per hour after contingency, tax and rounding`,
      `Timeline: ${i.weeks.build.toFixed(1)} build + ${i.weeks.review.toFixed(1)} review + ${i.weeks.buffer.toFixed(1)} buffer = ${i.weeks.total.toFixed(1)} weeks`,
      ...(i.budget > 0 ? [`Client budget: ${inr(i.budget)}, quote is ${i.total <= i.budget ? 'within it' : `${inr(i.total - i.budget)} over it`}`] : []),
    ]),
    '## Tasks',
    ...i.tasks.flatMap((m) => [`### ${m.name}`, bullets(m.tasks.map(([n, lo, mid, hi]) => `${n}: ${mid} h (${lo} to ${hi})`))]),
    ...(i.open.length ? ['## Still open', bullets(i.open)] : []),
  ].join('\n\n');
}
