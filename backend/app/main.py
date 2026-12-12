from __future__ import annotations

import logging
import os
import re
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from .ai_merge import merge_ai_proposals
from .llm import extract_with_llm, llm_configured
from .rules import (
    analyse_request,
    apply_client_reply,
    collect_questions,
    score_items,
)
from .schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    RefineRequest,
    ReplyRequest,
    ReplyResponse,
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


async def _build_analysis(
    request: AnalyzeRequest,
    refinement: RefineRequest | None = None,
) -> AnalyzeResponse:

    text = request.text.strip()

    project_type, items, quote_gate = analyse_request(
        text, request.project_type
    )

    ai_used = False
    engine = "rules"

    notice = (
        "Rules-only mode is active. Add an LLM API key "
        "to enable optional extraction; all confirmation "
        "gates stay server-side."
    )

    if refinement is None:
        llm = await extract_with_llm(
            text, project_type.value
        )

    else:
        previous = [
            item.model_dump(
                mode="json",
                include={
                    "key",
                    "label",
                    "kind",
                    "status",
                    "polarity",
                    "quote",
                    "condition",
                    "flags",
                    "questions",
                },
            )
            for item in refinement.previous_items
        ]

        llm = await extract_with_llm(
            text,
            project_type.value,
            previous_items=previous,
            feedback=refinement.feedback,
        )

        if llm.items is None:

            if llm.error == "no_key":
                raise HTTPException(
                    status_code=503,
                    detail=(
                        "AI refinement is unavailable. "
                        "Configure an LLM API key."
                    ),
                )

            raise HTTPException(
                status_code=502,
                detail=(
                    "AI refinement failed. "
                    "Your original result is unchanged."
                ),
            )

    if llm.items is not None:

        proposals = llm.items

        # Reject invented conditions during refinement.
        if refinement is not None:
            proposals = [
                p for p in proposals
                if not p.get("condition")
                or quote_is_exact(text, p["condition"])
            ]

        items, stats = merge_ai_proposals(
            text, items, proposals
        )

        ai_used = True
        engine = "rules + AI"

        rejected = (
            stats["rejected"]
            + llm.dropped
            + len(llm.items)
            - len(proposals)
        )

        notice = (
            f"AI ({llm.provider}) proposed "
            f"{stats['proposed']} items; "
            f"{stats['added']} added, "
            f"{stats['reconciled']} cross-checked "
            f"against rules, {rejected} rejected. "
            "Review flags still require a person."
        )

        if refinement is not None:
            notice = "AI refinement completed. " + notice

        quoted = [
            item for item in items if item.quote
        ]

        verified = sum(
            quote_is_exact(text, item.quote or "")
            for item in quoted
        )

        quote_gate = (
            f"{verified}/{len(quoted)} quotes verified"
        )

    elif llm.error and llm.error != "no_key":

        notice = (
            f"The AI step was unavailable ({llm.error}); "
            "showing the rules-only result. "
            "Gates are unchanged."
        )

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


@app.post("/api/analyze", response_model=AnalyzeResponse)
async def analyze(
    request: AnalyzeRequest,
) -> AnalyzeResponse:

    return await _build_analysis(request)


@app.post("/api/refine", response_model=AnalyzeResponse)
async def refine(
    request: RefineRequest,
) -> AnalyzeResponse:

    if any(
        item.edited
        or item.team_note
        or item.source not in {"Request", "Checklist"}
        for item in request.previous_items
    ):
        raise HTTPException(
            status_code=409,
            detail=(
                "Refine before editing or "
                "applying client replies."
            ),
        )

    return await _build_analysis(
        request,
        refinement=request,
    )


@app.post("/api/reply", response_model=ReplyResponse)
def reply(request: ReplyRequest) -> ReplyResponse:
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

    return ReplyResponse(
        items=items,
        questions=collect_questions(items),
        before_score=before_score,
        after_score=after_score,
        changes=changes,
        matched_count=matched_count,
        message=message,
    )
