"""AI question rewriting: a rewrite survives only if it adds no new facts and keeps the old ones."""
from __future__ import annotations

import re
import unicodedata
from typing import Any

from .llm import security_rule
from .rules import FEATURE_SPECS, TOP_SPECS

MAX_REWRITE_CHARS = 300

REWRITE_PROMPT = (
    "You rewrite questions that a freelancer or agency will send to a client, so they are clearer and politer.\n\n"
    + security_rule("client request, and every question,")
    + """

RULES
1. Keep the meaning and every choice the question offers. Keep quoted words exactly, inside quotes.
2. Never add a number, date, price, feature, product or company name. Do not add examples or suggestions.
3. Keep the language of the original question. One or two short sentences.

OUTPUT: return ONLY a JSON object: {"rewrites":[{"id":"deadline","text":"..."}]}"""
)

NUMBER_WORDS = re.compile(
    r"\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|"
    r"hundred|thousand|lakhs?|crores?|million|dozen|couple|hazaar|hazar|"
    r"one(?=\s+(?:page|screen|round|revision|product|day|week|month|year)\b))\b", re.I)
DATE_WORDS = re.compile(
    r"\b(?:january|february|march(?=\s+\d)|april|june|july|august|september|october|november|december|"
    r"(?:in|by|before|until|of|early|mid)\s+may|monday|tuesday|wednesday|thursday|friday|saturday|sunday|"
    r"today|tomorrow|tonight|weekend|(?:next|this|coming)\s+(?:week|month|year|quarter)|end of (?:the )?(?:week|month|year))\b", re.I)
PRICE_WORDS = re.compile(r"[₹$€£]|\b(?:rs\.?|inr|usd|eur|gbp|rupees?|dollars?|free of charge|for free|discount)(?!\w)", re.I)
# Feature words the rules engine has no pattern for. Lower-case names outside this list can still pass.
EXTRA_FEATURES = re.compile(
    r"\b(?:seo|analytics|hosting|domain|notifications?|gallery|api|database|whatsapp|upi|otp|android|ios|maps?|"
    r"reviews?|wishlist|coupons?|invoices?|subscriptions?|tracking|delivery|inventory|loyalty|social media|dark mode)\b", re.I)
LINK = re.compile(r"https?://|www\.|\S+@\S+\.\w", re.I)
QUOTED = re.compile(r"[“\"]([^”\"]+)[”\"]")


def _digits(text: str) -> set[str]:
    """Numbers as ASCII digits, with thousands commas removed."""
    ascii_text = "".join(str(unicodedata.digit(c)) if c.isdigit() else c for c in text)
    return set(re.findall(r"\d+(?:\.\d+)?", re.sub(r"(?<=\d),(?=\d)", "", ascii_text)))


def _found(pattern: re.Pattern[str], text: str) -> set[str]:
    return {" ".join(m.group(0).casefold().split()) for m in pattern.finditer(text)}


def _names(text: str) -> set[str]:
    """Capitalised words that do not start a sentence, and acronyms: likely product or feature names."""
    names = set()
    for match in re.finditer(r"[A-Za-z][A-Za-z0-9+-]*", text):
        word, before = match.group(0), text[: match.start()].rstrip(" “\"'(")
        starts = not before or before[-1] in ".?!:\n"
        if any(c.isupper() for c in word[1:]) or (word[0].isupper() and not starts and word != "I"):
            names.add(word.casefold())
    return names


def rewrite_problem(original: str, rewrite: str, request_text: str) -> str | None:
    """Why this rewrite must be rejected, or None if it passes."""
    source = f"{original}\n{request_text}"
    if not rewrite or len(rewrite) > MAX_REWRITE_CHARS or "\n" in rewrite:
        return "length"
    if "?" in original and "?" not in rewrite:
        return "not_a_question"
    if LINK.search(rewrite) and not all(link in source for link in re.findall(r"\S*(?:://|www\.|@)\S*", rewrite)):
        return "link"
    if _digits(rewrite) - _digits(source):
        return "new_number"
    for name, pattern in (("new_number", NUMBER_WORDS), ("new_date", DATE_WORDS), ("new_price", PRICE_WORDS),
                          ("new_feature", EXTRA_FEATURES)):
        if _found(pattern, rewrite) - _found(pattern, source):
            return name
    if any(spec.regex.search(rewrite) and not spec.regex.search(source) for spec in (*FEATURE_SPECS, *TOP_SPECS)):
        return "new_feature"
    if _names(rewrite) - set(re.findall(r"[a-z0-9+-]+", source.casefold())):
        return "new_name"
    if _digits(original) - _digits(rewrite) or _found(NUMBER_WORDS, original) - _found(NUMBER_WORDS, rewrite):
        return "lost_value"
    if any(phrase.casefold() not in rewrite.casefold() for phrase in QUOTED.findall(original)):
        return "lost_quote"
    return None


def validate_rewrites(parsed: Any, originals: dict[str, str], request_text: str) -> tuple[dict[str, str], int]:
    """Return accepted rewrites keyed by question id and the number rejected."""
    if not isinstance(parsed, dict) or not isinstance(parsed.get("rewrites"), list):
        raise ValueError("missing rewrites array")
    good: dict[str, str] = {}
    rejected = 0
    for raw in parsed["rewrites"][:80]:
        key = raw.get("id") if isinstance(raw, dict) else None
        text = raw.get("text") if isinstance(raw, dict) else None
        if not isinstance(key, str) or not isinstance(text, str) or key not in originals or key in good:
            rejected += 1
            continue
        text = text.strip()
        if text == originals[key].strip():
            continue
        if rewrite_problem(originals[key], text, request_text):
            rejected += 1
            continue
        good[key] = text
    return good, rejected
