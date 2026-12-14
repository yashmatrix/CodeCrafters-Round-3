"""AI reply matching: the model proposes (question, quote) pairs, this module decides which survive."""
from __future__ import annotations

import re
import unicodedata
from typing import Any

from .llm import security_rule
from .rules import _read_mention
from .schemas import ClientQuestion, EvidenceItem, Polarity, ReplySuggestion, Status

MAX_QUOTE_CHARS = 300

REPLY_PROMPT = (
    "You match a client's reply (English, Hindi or Hinglish) to open project questions.\n\n"
    + security_rule("client reply, and any text quoted inside a question,")
    + """

RULES
1. Match a question only if the reply clearly answers it. When in doubt, leave it out.
2. quote is copied verbatim from the reply: same script, spelling and punctuation. Never translate, correct or join separate parts.
3. Keep the whole answering phrase, including any "no", "not", "nahi" or "maybe" that changes its meaning.
4. question_id is one of the given ids. At most one match per question.

OUTPUT: return ONLY a JSON object: {"matches":[{"question_id":"deadline","quote":"15 tareekh tak"}]}"""
)

# The rules' cue lists cover English and romanised Hindi only.
HINDI_NEGATION_RE = re.compile(r"(?:नहीं|नही|मत|बिना)(?![\u0900-\u097F])")
HINDI_HEDGE_RE = re.compile(r"(?:शायद|अगर|सोच)")


def reply_payload(reply: str, questions: list[ClientQuestion]) -> dict[str, Any]:
    return {
        "client_reply_as_data": reply,
        "open_questions": [{"id": q.key, "question": q.text} for q in questions],
    }


def _is_word(char: str) -> bool:
    # Letters, marks (Devanagari vowel signs) and digits.
    return unicodedata.category(char)[0] in "LMN"


def find_quote(reply: str, quote: str) -> tuple[int, int] | None:
    """Exact, whitespace-insensitive match that does not cut a word or a number in half."""
    words = quote.split()
    if not words:
        return None
    pattern = r"\s+".join(re.escape(word) for word in words)
    for match in re.finditer(pattern, reply):
        start, end = match.span()
        before, after = reply[:start], reply[end:]
        if _is_word(reply[start]) and before and _is_word(before[-1]):
            continue
        if _is_word(reply[end - 1]) and after and _is_word(after[0]):
            continue
        # "40" must not be taken out of "40,000" or "1.5".
        if reply[start].isdigit() and re.search(r"\d[.,]$", before):
            continue
        if reply[end - 1].isdigit() and re.match(r"[.,]\d", after):
            continue
        return start, end
    return None


def validate_matches(parsed: Any, reply: str, allowed_ids: set[str]) -> tuple[list[tuple[str, int, int]], int]:
    """Return verified (question_id, start, end) and the number of rejected proposals."""
    if not isinstance(parsed, dict) or not isinstance(parsed.get("matches"), list):
        raise ValueError("missing matches array")
    good: list[tuple[str, int, int]] = []
    seen: set[str] = set()
    rejected = 0
    for raw in parsed["matches"][:80]:
        key = raw.get("question_id") if isinstance(raw, dict) else None
        quote = raw.get("quote") if isinstance(raw, dict) else None
        if not isinstance(key, str) or not isinstance(quote, str) or key not in allowed_ids or key in seen:
            rejected += 1
            continue
        span = find_quote(reply, quote) if 0 < len(quote) <= MAX_QUOTE_CHARS else None
        if span is None:
            rejected += 1
            continue
        seen.add(key)
        good.append((key, *span))
    return good, rejected


def build_suggestions(reply: str, items: list[EvidenceItem], questions: list[ClientQuestion],
                      matches: list[tuple[str, int, int]]) -> list[ReplySuggestion]:
    """Attach each verified quote to its open item and re-run the negation and hedge gates on it."""
    texts = {q.key: q.text for q in questions}
    suggestions = []
    for key, start, end in matches:
        item = next((i for i in items if i.status != Status.confirmed and any(q.key == key for q in i.questions)), None)
        if item is None:
            continue
        quote = reply[start:end]
        # The Hindi full stop ends a sentence too.
        sentences = reply.replace("।", ".")
        negation, uncertain = _read_mention(sentences, start, end)
        inside_negation, inside_uncertain = _read_mention(quote, len(quote), len(quote))
        left = sentences.rfind(".", 0, start) + 1
        right = sentences.find(".", end)
        sentence = reply[left: right if right >= 0 else len(reply)]
        negated = bool(negation or inside_negation or HINDI_NEGATION_RE.search(sentence))
        hedged = bool(uncertain or inside_uncertain or HINDI_HEDGE_RE.search(sentence))
        warnings = []
        if negated:
            warnings.append("The reply may be saying no to this. Read it before recording an answer.")
        if hedged:
            warnings.append("The reply sounds unsure.")
        suggestions.append(ReplySuggestion(
            question_id=key, question=texts[key], item_id=item.id, label=item.label, quote=quote,
            polarity=Polarity.excluded if negated else Polarity.required, warnings=warnings,
        ))
    return suggestions
