"""AI proposal wording, drafted from Confirmed items only and rejected if it adds a fact."""
from __future__ import annotations

import re
from typing import Any

from .llm import security_rule
from .rewrite_ai import DATE_WORDS, LINK, NUMBER_WORDS, PRICE_WORDS, _digits, _found, _names
from .rules import DATE_RE, FEATURE_SPECS, TOP_SPECS
from .schemas import EvidenceItem, Polarity, Status

PROPOSAL_PROMPT = (
    "You draft short, plain wording for a proposal that a freelancer will review and send to a client.\n\n"
    + security_rule("list of confirmed items, including every label, quote and note,")
    + """

RULES
1. Use only the items given. Do not add features, services, numbers, dates, prices, tools or company names.
2. summary: 2 to 4 sentences on what will be delivered. Do not mention excluded items there.
3. assumptions: up to 5 short sentences, each following directly from one item. Give that item's id.
4. exclusions: one short sentence per item marked excluded, with its id. None if nothing is excluded.
5. Write in the requested language. Do not capitalise words mid-sentence unless an item does.

OUTPUT: return ONLY a JSON object:
{"summary":"...","assumptions":[{"item_id":"item-001","text":"..."}],"exclusions":[{"item_id":"item-002","text":"..."}]}"""
)

# Words that would promise something the client never confirmed.
COMMITMENTS = re.compile(
    r"\b(?:hosting|domain|seo|analytics|maintenance|support|warranty|training|free|unlimited|guarantee[ds]?)\b", re.I)
UNIT_PAIR = re.compile(
    r"\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)[\s-]*(page|screen|product|round|revision|day|week|month|year|hour)s?\b", re.I)


def confirmed_items(items: list[EvidenceItem]) -> list[dict[str, str]]:
    """The whole model input. Budget items stay out so the draft cannot talk about money."""
    return [
        {
            "id": item.id,
            "label": item.label,
            # Same fallback as the proposal's "Confirmed details": the note only when there is no quote.
            "words": item.quote or item.team_note or "",
            "scope": "excluded" if item.polarity == Polarity.excluded else "included",
        }
        for item in items
        if item.status == Status.confirmed and item.key != "budget"
    ]


def _squash(text: str) -> str:
    return " ".join(text.casefold().split())


def _pairs(text: str) -> set[tuple[str, str]]:
    return {(number.casefold(), unit.casefold()) for number, unit in UNIT_PAIR.findall(text)}


def added_fact(draft: str, source: str) -> str | None:
    """Why the draft must be rejected, or None."""
    if LINK.search(draft):
        return "link"
    if _digits(draft) - _digits(source) or _found(NUMBER_WORDS, draft) - _found(NUMBER_WORDS, source):
        return "new_number"
    if _pairs(draft) - _pairs(source):
        return "new_number"
    plain = _squash(source)
    if any(not re.search(rf"(?<!\w){re.escape(_squash(m.group(0)))}(?!\w)", plain) for m in DATE_RE.finditer(draft)) or _found(DATE_WORDS, draft) - _found(DATE_WORDS, source):
        return "new_date"
    if _found(PRICE_WORDS, draft) - _found(PRICE_WORDS, source):
        return "new_price"
    if _found(COMMITMENTS, draft) - _found(COMMITMENTS, source):
        return "new_feature"
    if any(spec.regex.search(draft) and not spec.regex.search(source) for spec in (*FEATURE_SPECS, *TOP_SPECS)):
        return "new_feature"
    if _names(draft) - set(re.findall(r"[a-z0-9+-]+", source.casefold())) - {"client"}:
        return "new_name"
    return None


def validate_draft(parsed: Any, items: list[dict[str, str]]) -> dict[str, Any]:
    """Return {"draft": ...} or {"rejected": reason}. Raises ValueError on a wrong shape."""
    if not isinstance(parsed, dict) or not isinstance(parsed.get("summary"), str) \
            or not all(isinstance(parsed.get(k, []), list) for k in ("assumptions", "exclusions")):
        raise ValueError("wrong draft shape")
    ids = {item["id"] for item in items}
    excluded = {item["id"] for item in items if item["scope"] == "excluded"}

    def bullets(name: str, allowed: set[str]) -> list[str]:
        return [
            " ".join(raw["text"].split())
            for raw in parsed.get(name, [])
            if isinstance(raw, dict) and isinstance(raw.get("text"), str) and raw["text"].strip()
            and isinstance(raw.get("item_id"), str) and raw["item_id"] in allowed
        ][:6]

    draft = {
        "summary": " ".join(parsed["summary"].split()),
        "assumptions": bullets("assumptions", ids),
        "exclusions": bullets("exclusions", excluded),
    }
    lines = [draft["summary"], *draft["assumptions"], *draft["exclusions"]]
    if not draft["summary"] or len(draft["summary"]) > 900 or any(len(line) > 300 for line in lines[1:]):
        return {"rejected": "length"}
    source = "\n".join(f"{item['label']}\n{item['words']}" for item in items)
    reason = added_fact("\n".join(lines), source)
    return {"rejected": reason} if reason else {"draft": draft}
