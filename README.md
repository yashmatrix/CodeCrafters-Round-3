# BriefReady

Clients rarely send a proper brief. They send a line like *"Build a modern website quickly"* or a half-Hinglish WhatsApp message, and the freelancer or agency ends up guessing scope, price and dates.

BriefReady takes that raw request and splits it into three groups:

- **Confirmed**: clearly stated, backed by an exact quote from the request.
- **Unclear**: vague, hedged, negated, or contradicting something else.
- **Missing**: a decision the request never mentions (deadline, budget, revisions, payment method, and so on).

From there it generates client questions, a brief, a priced proposal, and a shareable link. A person reviews everything before it counts. Nothing is confirmed on the tool's say-so alone.

## Try it

1. Open the app and pick one of the four sample requests (English or Hinglish), or paste your own (up to 4,000 characters).
2. Click **Analyze** and go through the five stages in the top bar: **Request → Review → Questions → Brief → Share**.
3. On the Questions stage, **Fill demo answers** simulates a client replying, so you can see the brief and proposal complete without typing.
4. The proposal panel (under Brief) needs a rate and business name once. After that it prices the confirmed scope.

The app works without any API key. With a key, AI is added on top, never in place of the rule checks.

## How a request is checked

Every extracted point passes through three gates on the server:

| Gate | What it does |
|---|---|
| 1. Evidence | The quote must appear in the original text (whitespace-normalised). No quote, no Confirmed. |
| 2. Interpretation | Negation ("no payment gateway", "nahi chahiye"), conditions ("maybe", "if there is time"), conflicting dates or numbers ("3 screens only. 5 would be better") and known scope tensions are flagged and kept Unclear. |
| 3. Completeness | A checklist per project type (website, app, design, content) adds Missing items that become questions. |

A flagged, vague or Missing item can't be switched to Confirmed from the dropdown. It needs an explicit reading chosen by the reviewer or a recorded client confirmation.

The result also gets a clarity and scope-risk score (Low / Medium / High), which drives the contingency in the proposal.

## What the app does

**Review**
- Three panes: highlighted source text, item list, generated output.
- "Where each point came from" shows the rule or AI step behind every item.
- Conflicting values are resolved by picking one; vague terms can be given concrete options (see AI features).

**Questions**
- Prioritised client questions, each with why it matters and a suggested default.
- Answer-back: paste the client's reply (English, Hindi or Hinglish). It is matched to open questions, the gates re-run, and a before/after view shows what changed.
- Duplicate questions across items are merged.

**Brief**
- Editable brief and checklist containing Confirmed items only; everything else sits under *To be confirmed*.
- Hand edits survive when answers come in later.
- Copy, or download as Markdown.

**Proposal and pricing** *(frontend-only, no server needed)*
- Maps confirmed features (pages, cart, COD, admin, bookings, gateway and so on) to a task catalogue with min / likely / max hours.
- Each module is marked Confirmed, Needs review, Excluded, Optional or Unconfirmed, with the client's quote as evidence. Excluded items are never priced.
- Questions show which modules their answer could add to the quote.
- Settings: hourly rate, weekly capacity, review time, buffer, GST, revisions, validity, warranty, payment milestones (with presets), UPI/bank details, standard terms.
- Contingency is set from the risk score. Budget is picked up from the request text and compared with the quote.
- Essential / Enhanced / Advanced packages.
- Preliminary proposal until the client confirms the brief, then final. English or Hinglish.
- Internal breakdown (hours, tasks) and client preview are shown separately; the internal one can be downloaded.
- Optional AI task breakdown for a feature that isn't in the catalogue.

**Share**
- Client link in three modes: brief only, questions only, or both. The whole payload sits in the URL hash, so there is no server or database. Only labels leave the app; quotes, notes and flags do not.
- The client opens the link, approves suggested defaults or types answers, and copies a reply message back.
- Standalone HTML page for clients, as an alternative to the link.
- Proposal link with the same approach: the client can send back an acceptance message by email, WhatsApp or copy-paste, and the app reads it. This is a record, not a legal signature.
- Approved versions with line-by-line diffs, change orders for new work, and actual hours after delivery. Once three projects have actuals, estimates can calibrate against past accuracy.
- Local request history (last 10).

## Optional AI features

All are off unless a provider key is set. Each is a single JSON-mode call and every output is validated before the user sees it. In all cases the pasted text is treated as data, not instructions.

| Feature | Endpoint | Trigger | Safeguard |
|---|---|---|---|
| Extraction | `POST /api/analyze` | Every analysis | Proposed items must pass the quote gate. AI-only items stay flagged for review. |
| Reply matching | `POST /api/reply` | Open questions remain after rules run | Quote must exist in the reply and the question must be open. Returned as suggestions; nothing changes until accepted. Negated or unsure quotes can't be accepted as-is. |
| Question rewrite | `POST /api/questions/rewrite` | **Rewrite with AI** button | Rejected if it adds numbers, dates, prices, links, features or names, or drops a number or quoted phrase. Original stays available. |
| Proposal draft | `POST /api/proposal/draft` | Proposal panel | Built from Confirmed items only, budget excluded. Whole draft rejected if it adds anything not in the input. Needs **Accept**. |
| Vague-term options | `POST /api/vague/options` | **Suggest meanings** on a vague item | Options with new numbers, names or instruction-like wording are dropped. Item stays Unclear. |
| Task breakdown | `POST /api/decompose` | Estimate for an unlisted feature | Editable hours; the user can type their own instead. |

The word-based checks can't catch every change in meaning, which is why each AI output waits for a person.

Supported providers: Gemini, Anthropic and OpenAI-compatible APIs. Set `LLM_PROVIDER` if more than one key is present.

```dotenv
# backend/.env
LLM_PROVIDER=gemini
GEMINI_API_KEY=your-key
GEMINI_MODEL=gemini-2.5-flash
# or ANTHROPIC_API_KEY / ANTHROPIC_MODEL, or OPENAI_API_KEY / OPENAI_MODEL / OPENAI_BASE_URL
```

Failures (`no_key`, `timeout`, `http_<status>`, `bad_format`) fall back to the rules result, and the UI says so. Check the provider's data-handling terms before sending real client text.

`GET /api/health` reports status and whether a key is configured.

## Run locally

Needs Python 3.11+ and Node 22.12+.

```bash
# terminal 1: backend
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn --env-file .env app.main:app --reload --port 8000   # drop --env-file if there is no .env

# terminal 2: frontend
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. API docs are at `http://127.0.0.1:8000/docs`. Vite proxies `/api` to the backend; override with `VITE_API_PROXY_TARGET`.

**Docker:** `docker compose --env-file backend/.env up --build`, then open `http://localhost:8080`.

**Hosted:** `vercel.json` deploys backend and frontend as two services. For other hosts, see `README-DEPLOYMENT.md` (set `CORS_ORIGINS` and `VITE_API_BASE_URL`).

## Tests

```bash
cd backend && python -m pytest -q     # rules, gates, reply matching, every AI validator, 24 hand-labelled requests
cd frontend && npm test               # share links, reply suggestions, AI draft and option checks
```

## Where things are

```text
backend/app/
  rules.py          gates, checklists, scoring, reply matching
  main.py           routes
  llm.py            provider calls (Gemini / Anthropic / OpenAI-compatible)
  ai_merge.py       merges AI proposals into rule results under the quote gate
  reply_ai.py  rewrite_ai.py  proposal_ai.py  options_ai.py    prompt + validator for each AI feature
  schemas.py        Pydantic models
backend/tests/      pytest suite and hand-labelled fixtures
frontend/src/
  App.tsx           stage flow and review UI
  components/       Review, Brief, Proposal, Share, History, client-facing pages
  lib/proposal.ts   scope, hours, pricing, payment schedule, calibration
  lib/proposalDoc.ts  proposal text in English and Hinglish
  lib/clientShare.ts, share.ts   link encoding for brief and proposal
  data/features.json, processes.json, presets.json   task catalogue and sample requests
```

## Stack

React 19, Vite 8, Tailwind CSS 3.4, TypeScript · FastAPI 0.165, Pydantic v2, httpx · Python regex rules with a small cue-word lexicon · pytest and Vitest.

## Privacy and limits

- No accounts, database, analytics or cookies. The server doesn't store requests and doesn't log bodies.
- The browser keeps proposal settings, request history, approved versions and calibration data in `localStorage`. They stay on that device.
- Pasted text goes to the backend, and to the AI provider if one is configured.
- The rules engine is heuristic. It can miss context or flag harmless wording, so human review stays in the loop.
- Hour estimates come from a fixed catalogue and are a starting point, not a quote guarantee.
- Not included: user accounts, payment processing, contract signing, project management.
