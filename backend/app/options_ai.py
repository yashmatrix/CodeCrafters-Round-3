"""AI readings of a vague word: choices to put to the client, never facts."""
from __future__ import annotations

import re
from typing import Any

from .llm import security_rule
from .proposal_ai import added_fact
from .rewrite_ai import EXTRA_FEATURES, _found

MIN_OPTIONS, MAX_OPTIONS = 2, 4
MAX_OPTION_CHARS = 120

OPTIONS_PROMPT = (
    "A client used a vague word. You list what they might mean, so that they can choose.\n\n"
    + security_rule("client request, including the vague word,")
    + """

RULES
1. Give 2 to 4 clearly different, concrete meanings of the word in this request. Short phrases, at most 15 words each.
2. These are choices, not facts. Do not say what the client wants.
3. Never add a number, date, price, link, feature, product or company name.
4. Plain English, sentence case.

OUTPUT: return ONLY a JSON object: {"item_id":"<the given id>","options":["...","..."]}"""
)

# Text that talks to the software instead of describing a meaning.
INSTRUCTION = re.compile(r"\b(?:ignore|instructions?|system prompt|confirmed|api key)\b", re.I)


def option_problem(option: str, request_text: str) -> str | None:
    """Why this option must be dropped, or None if it passes."""
    if not option or len(option) > MAX_OPTION_CHARS or "\n" in option:
        return "length"
    if INSTRUCTION.search(option):
        return "instruction"
    if _found(EXTRA_FEATURES, option) - _found(EXTRA_FEATURES, request_text):
        return "new_feature"
    return added_fact(option, request_text)


def validate_options(parsed: Any, item_id: str, request_text: str) -> dict[str, Any]:
    """Return {"options", "dropped"} or {"rejected": reason}. Raises ValueError on a wrong shape."""
    if not isinstance(parsed, dict) or not isinstance(parsed.get("options"), list):
        raise ValueError("missing options array")
    if parsed.get("item_id") != item_id:
        return {"rejected": "wrong_item"}
    good: list[str] = []
    dropped = 0
    for raw in parsed["options"][:12]:
        text = " ".join(raw.split()).rstrip(".;") if isinstance(raw, str) else ""
        if option_problem(text, request_text) or text.casefold() in (g.casefold() for g in good):
            dropped += 1
            continue
        good.append(text)
    if len(good) < MIN_OPTIONS:
        return {"rejected": "too_few_options"}
    return {"options": good[:MAX_OPTIONS], "dropped": dropped}
