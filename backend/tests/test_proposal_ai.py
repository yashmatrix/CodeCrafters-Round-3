import pytest
from fastapi.testclient import TestClient

from app import main as m
from app.llm import JsonResult
from app.proposal_ai import confirmed_items, validate_draft
from app.rules import analyse_request
from app.schemas import ProjectType

client = TestClient(m.app)
ITEMS = [
    {"id": "item-001", "label": "Online store", "words": "online store", "scope": "included"},
    {"id": "item-002", "label": "Pages: 5 pages", "words": "5 pages by 15 December", "scope": "included"},
    {"id": "item-003", "label": "Payment gateway", "words": "no payment gateway", "scope": "excluded"},
]


def draft(summary="We will build your online store with 5 pages by 15 December.", assumptions=(), exclusions=()):
    return {"summary": summary, "assumptions": [{"item_id": i, "text": t} for i, t in assumptions],
            "exclusions": [{"item_id": i, "text": t} for i, t in exclusions]}


def test_accepts_faithful_draft():
    result = validate_draft(draft(assumptions=[("item-002", "The site has 5 pages.")],
                                  exclusions=[("item-003", "A payment gateway is not included.")]), ITEMS)
    assert result["draft"]["exclusions"] == ["A payment gateway is not included."]


@pytest.mark.parametrize("summary,reason", [
    ("We will build 8 pages.", "new_number"),
    ("We will run 5 rounds.", "new_number"),
    ("We will launch on 5 December.", "new_date"),
    ("We will launch next week.", "new_date"),
    ("The store costs ₹5.", "new_price"),
    ("We include free hosting.", "new_feature"),
    ("We will add a blog.", "new_feature"),
    ("We will connect Shopify.", "new_name"),
    ("Details at www.evil.test today.", "link"),
])
def test_rejects_added_facts(summary, reason):
    assert validate_draft(draft(summary), ITEMS) == {"rejected": reason}


def test_an_invented_fact_in_a_bullet_rejects_everything():
    assert validate_draft(draft(assumptions=[("item-001", "Delivery takes 3 weeks.")]), ITEMS) == {"rejected": "new_number"}


def test_drops_bullets_with_wrong_ids():
    result = validate_draft(draft(assumptions=[("item-999", "Anything.")], exclusions=[("item-001", "No store.")]), ITEMS)
    assert result["draft"]["assumptions"] == [] and result["draft"]["exclusions"] == []


def test_wrong_shape_raises():
    with pytest.raises(ValueError):
        validate_draft({"summary": 1}, ITEMS)


def test_only_confirmed_items_reach_the_model(monkeypatch):
    _, items, _ = analyse_request("Build an online store. Maybe a blog. Budget ₹40,000.", ProjectType.website)
    sent = []

    async def fake(system, payload, validator):
        sent.append(payload)
        return JsonResult(error="http_429")

    monkeypatch.setattr(m, "call_json", fake)
    response = client.post("/api/proposal/draft", json={"items": [i.model_dump(mode="json") for i in items]}).json()
    assert response["status"] == "failed" and response["error"] == "http_429"
    words = str(sent[0]["confirmed_items_as_data"])
    assert "online store" in words and "blog" not in words.lower() and "40,000" not in words
    assert confirmed_items([]) == []
    assert client.post("/api/proposal/draft", json={"items": []}).json()["status"] == "skipped"
