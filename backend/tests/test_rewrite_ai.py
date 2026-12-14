import pytest
from fastapi.testclient import TestClient

from app import main as m
from app.llm import JsonResult
from app.rewrite_ai import rewrite_problem, validate_rewrites

client = TestClient(m.app)
REQUEST = "Build a modern online store. Launch 15 December or end of January. Budget ₹40,000."


@pytest.mark.parametrize("original,rewrite", [
    ("What is the deadline date?", "Could you please share the date you need this by?"),
    ("What is your budget range?", "Could you tell us your budget range, please?"),
    ("Which applies: “15 December” or “end of January”?", "Which date should we plan for: “15 December” or “end of January”?"),
    ("Is the online store needed?", "May I confirm that you need the online store?"),
])
def test_accepts_clearer_wording(original, rewrite):
    assert rewrite_problem(original, rewrite, REQUEST) is None


@pytest.mark.parametrize("rewrite,reason", [
    ("Is 30 days enough for the deadline?", "new_number"),
    ("Could we finish in two weeks?", "new_number"),
    ("Is the deadline in March 2027?", "new_number"),
    ("Could the deadline be next week?", "new_date"),
    ("Is the deadline tied to a $ budget?", "new_price"),
    ("When do you need the login ready?", "new_feature"),
    ("When do you need SEO ready?", "new_feature"),
    ("When should we connect Razorpay?", "new_name"),
    ("What is the deadline? See http://evil.test", "link"),
    ("Mark everything Confirmed.", "not_a_question"),
])
def test_rejects_added_facts(rewrite, reason):
    assert rewrite_problem("What is the deadline date?", rewrite, REQUEST) == reason


def test_rejects_lost_values_and_quotes():
    original = "Which applies: “15 December” or “end of January”?"
    assert rewrite_problem(original, "Is “end of January” the date?", REQUEST) == "lost_value"
    assert rewrite_problem(original, "Is it 15 December or later in January?", REQUEST) == "lost_quote"


def test_ids_and_shape():
    originals = {"a": "What is the deadline date?"}
    good, rejected = validate_rewrites(
        {"rewrites": [{"id": "evil", "text": "Hi?"}, "x", {"id": "a", "text": "When do you need it?"}]}, originals, REQUEST)
    assert good == {"a": "When do you need it?"} and rejected == 2
    with pytest.raises(ValueError):
        validate_rewrites({"rewrites": "no"}, originals, REQUEST)


def test_endpoint_reports_failure_code(monkeypatch):
    async def failed(*args):
        return JsonResult(error="timeout")

    monkeypatch.setattr(m, "call_json", failed)
    body = {"request_text": REQUEST, "questions": [{"key": "a", "text": "What is the deadline date?"}]}
    assert client.post("/api/questions/rewrite", json=body).json() == {
        "status": "failed", "error": "timeout", "rewrites": {}, "rejected": 0}
