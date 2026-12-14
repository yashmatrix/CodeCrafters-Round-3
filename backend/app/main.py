from __future__ import annotations

import logging
import os
import re
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from .ai_merge import merge_ai_proposals
from pydantic import BaseModel, Field

from .llm import call_json, decompose_with_llm, extract_with_llm, llm_configured
from .reply_ai import REPLY_PROMPT, build_suggestions, find_quote, reply_payload, validate_matches
from .options_ai import OPTIONS_PROMPT, validate_options
from .proposal_ai import PROPOSAL_PROMPT, confirmed_items, validate_draft
from .rewrite_ai import REWRITE_PROMPT, validate_rewrites
from .rules import (
    analyse_request,
    apply_client_reply,
    collect_questions,
    score_items,
)
from .schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    ProposalDraftRequest,
    ProposalDraftResponse,
    ReplyRequest,
    ReplyResponse,
    RewriteRequest,
    RewriteResponse,
    Status,
    VagueOptionsRequest,
    VagueOptionsResponse,
)

logger = logging.getLogger("briefready")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("BriefReady API started; request content is not persisted.")
    yield
    logger.info("BriefReady API stopped.")


app = FastAPI(
    title="BriefReady API",
    version="1.0.0",
    description="Evidence-gated project brief extraction and review.",
    lifespan=lifespan,
)

allowed_origins = [origin.strip() for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if origin.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "service": "BriefReady API",
        "llm_configured": llm_configured(),
        "storage": "none",
    }


def quote_is_exact(text: str, quote: str) -> bool:
    collapse = lambda value: re.sub(r"\s+", " ", value).strip()
    return bool(collapse(quote)) and collapse(quote) in collapse(text)


class DecomposeRequest(BaseModel):
    text: str = Field(min_length=1, max_length=4000)
    deliverable: str = Field(min_length=1, max_length=200)


@app.post("/api/decompose")
async def decompose(request: DecomposeRequest):
    modules = await decompose_with_llm(request.text, request.deliverable)
    if modules is None:
        raise HTTPException(503, "AI breakdown is unavailable. Enter the hours yourself.")
    return {"modules": modules}


@app.post("/api/analyze", response_model=AnalyzeResponse)
async def analyze(request: AnalyzeRequest) -> AnalyzeResponse:
    text = request.text.strip()
    project_type, items, quote_gate = analyse_request(text, request.project_type)
    ai_used = False
    engine = "rules"
    notice = "Rules-only mode is active. Add an LLM API key to enable optional extraction; all confirmation gates stay server-side."

    llm = await extract_with_llm(text, project_type.value)
    if llm.items is not None:
        items, stats = merge_ai_proposals(text, items, llm.items)
        ai_used = True
        engine = "rules + AI"
        rejected = stats["rejected"] + llm.dropped
        notice = (
            f"AI ({llm.provider}) proposed {stats['proposed']} items; {stats['added']} added, "
            f"{stats['reconciled']} cross-checked against rules, {rejected} rejected by the quote gate. "
            "Review flags still require a person."
        )
        quoted = [item for item in items if item.quote]
        verified = sum(quote_is_exact(text, item.quote or "") for item in quoted)
        quote_gate = f"{verified}/{len(quoted)} quotes verified"
    elif llm.error and llm.error != "no_key":
        notice = f"The AI step was unavailable ({llm.error}); showing the rules-only result. Gates are unchanged."

    return AnalyzeResponse(
        original_text=text,
        project_type=project_type,
        items=items,
        questions=collect_questions(items),
        score=score_items(items),
        quote_gate=quote_gate,
        engine=engine,
        ai_used=ai_used,
        notice=notice,
    )


@app.post("/api/reply", response_model=ReplyResponse)
async def reply(request: ReplyRequest) -> ReplyResponse:
    try:
        items, before_score, after_score, changes, matched_count, message = apply_client_reply(
            request.original_text,
            request.project_type,
            request.items,
            request.reply_text,
        )
    except Exception as exc:  # Defensive boundary for user-edited item payloads.
        logger.exception("Could not apply client reply")
        raise HTTPException(status_code=422, detail="Could not apply the client reply to the current review.") from exc

    questions = collect_questions(items)
    ai: dict[str, Any] = {"ai_status": "skipped"}
    # Items the rules already read from this reply are settled by the rules; the model cannot override them.
    by_rules = {change.item_id for change in changes}
    open_questions = [
        q for q in questions
        if not any(i.id in by_rules for i in items if any(x.key == q.key for x in i.questions))
    ]
    if open_questions:
        result = await call_json(
            REPLY_PROMPT,
            reply_payload(request.reply_text, open_questions),
            lambda parsed: validate_matches(parsed, request.reply_text, {q.key for q in open_questions}),
        )
        if result.error:
            ai = {"ai_status": "failed", "ai_error": result.error}
        else:
            matches, rejected = result.data
            ai = {
                "ai_status": "used",
                "ai_rejected": rejected,
                "ai_suggestions": build_suggestions(request.reply_text, items, open_questions, matches),
            }

    return ReplyResponse(
        **ai,
        items=items,
        questions=questions,
        before_score=before_score,
        after_score=after_score,
        changes=changes,
        matched_count=matched_count,
        message=message,
    )


@app.post("/api/questions/rewrite", response_model=RewriteResponse)
async def rewrite_questions(request: RewriteRequest) -> RewriteResponse:
    originals = {q.key: q.text for q in request.questions}
    result = await call_json(
        REWRITE_PROMPT,
        {
            "client_request_as_data": request.request_text,
            "questions": [{"id": key, "text": text} for key, text in originals.items()],
        },
        lambda parsed: validate_rewrites(parsed, originals, request.request_text),
    )
    if result.error:
        return RewriteResponse(status="failed", error=result.error)
    rewrites, rejected = result.data
    return RewriteResponse(status="used", rewrites=rewrites, rejected=rejected)


@app.post("/api/proposal/draft", response_model=ProposalDraftResponse)
async def proposal_draft(request: ProposalDraftRequest) -> ProposalDraftResponse:
    items = confirmed_items(request.items)
    if not items:
        return ProposalDraftResponse(status="skipped", error="no_confirmed_items")
    result = await call_json(
        PROPOSAL_PROMPT,
        {"language": "Hinglish (Latin script)" if request.lang == "hi" else "English", "confirmed_items_as_data": items},
        lambda parsed: validate_draft(parsed, items),
    )
    if result.error:
        return ProposalDraftResponse(status="failed", error=result.error)
    if "rejected" in result.data:
        return ProposalDraftResponse(status="rejected", error=result.data["rejected"])
    return ProposalDraftResponse(status="used", draft=result.data["draft"])


@app.post("/api/vague/options", response_model=VagueOptionsResponse)
async def vague_options(request: VagueOptionsRequest) -> VagueOptionsResponse:
    item = request.item
    if item.kind != "vague" or item.status == Status.confirmed:
        return VagueOptionsResponse(status="skipped", error="not_vague", item_id=item.id)
    if not item.quote or find_quote(request.request_text, item.quote) is None:
        return VagueOptionsResponse(status="skipped", error="bad_quote", item_id=item.id)
    result = await call_json(
        OPTIONS_PROMPT,
        {"client_request_as_data": request.request_text, "vague_item": {"id": item.id, "word": item.quote}},
        lambda parsed: validate_options(parsed, item.id, request.request_text),
    )
    if result.error:
        return VagueOptionsResponse(status="failed", error=result.error, item_id=item.id)
    if "rejected" in result.data:
        return VagueOptionsResponse(status="rejected", error=result.data["rejected"], item_id=item.id)
    return VagueOptionsResponse(status="used", item_id=item.id, **result.data)
