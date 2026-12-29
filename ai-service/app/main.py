"""
CodeViz AI Teacher Service (FastAPI on port 8001).

Converts verified execution traces into beginner-friendly English and
conversational Tamil explanations, and answers contextual doubts grounded
in the exact code line, step number, and variable snapshot.
"""

from __future__ import annotations

import json
import os
from typing import Any, Dict, List, Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.bilingual_teacher import answer_doubt_offline, explain_step
from app.llm_client import call_llm_json, get_llm_status

app = FastAPI(title="CodeViz AI Teacher Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in os.getenv("CORS_ALLOWED_ORIGINS", "http://localhost:5173,http://localhost:3000,http://localhost:8080").split(",") if o.strip()],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS", "HEAD"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.middleware("http")
async def add_security_headers(request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["X-XSS-Protection"] = "0"
    return response


class ExplainRequest(BaseModel):
    questionText: Optional[str] = ""
    sourceCode: str = ""
    steps: List[Dict[str, Any]] = Field(default_factory=list)
    language: str = "en"


class DoubtRequest(BaseModel):
    studentQuestion: str = Field(..., min_length=1, max_length=1000)
    originalQuestion: Optional[str] = ""
    sourceCode: str = ""
    selectedLine: str = ""
    lineNumber: int = 1
    stepNumber: int = 1
    eventType: str = ""
    evaluatedResult: Optional[str] = None
    variables: Dict[str, Any] = Field(default_factory=dict)
    previousEvents: List[str] = Field(default_factory=list)
    language: str = "en"


class TranslateRequest(BaseModel):
    steps: List[Dict[str, Any]] = Field(default_factory=list)
    targetLanguage: str = "ta"


@app.api_route("/", methods=["GET", "HEAD"])
def root():
    return {
        "status": "ok",
        "service": "codeviz-ai-service",
        "health": "/health",
    }


@app.get("/health")
def health():
    llm = get_llm_status()
    return {
        "status": "ok",
        "service": "codeviz-ai-service",
        "llmProvider": llm["provider"],
        "llmConfigured": llm["configured"],
        "llmModel": llm["model"],
        "activeMode": f"LLM_{llm['provider'].upper()}" if llm["configured"] else "TRACE_RULE_ENGINE",
    }


@app.post("/explain")
async def explain_trace(req: ExplainRequest):
    lang = "ta" if req.language == "ta" else "en"
    explanations = []
    for step in req.steps:
        en_exp = explain_step(step, "en")
        ta_exp = explain_step(step, "ta")
        explanations.append({
            "step": step.get("step"),
            "line": step.get("line"),
            "en": en_exp,
            "ta": ta_exp,
            "active": ta_exp if lang == "ta" else en_exp,
        })

    llm = get_llm_status()
    return {
        "language": lang,
        "aiSource": f"LLM_{llm['provider'].upper()}" if llm["configured"] else "TRACE_RULE_ENGINE",
        "llmConfigured": llm["configured"],
        "explanations": explanations,
    }


@app.post("/doubt")
async def answer_doubt(req: DoubtRequest):
    lang = "ta" if req.language == "ta" else "en"
    llm = get_llm_status()

    if llm["configured"]:
        sys_prompt = (
            "You are Prof. Viz, a warm, encouraging beginner-friendly Java teacher inside CodeViz. "
            "CRITICAL: Never invent variable values, outputs, or execution steps. Only use the verified "
            "execution state provided. Keep Java keywords in English. "
            + ("Respond in clear conversational Tamil (preserving Java keywords)." if lang == "ta" else "Respond in simple beginner-friendly English.")
            + " Return JSON with keys: answer, whyNeeded, currentValues, simpleExample, replayRecommended (bool), "
            "suggestedEmotion (one of happy, thinking, explaining, confused, surprised, celebrating, encouraging), followUpPrompt."
        )
        user_prompt = json.dumps({
            "originalQuestion": req.originalQuestion,
            "sourceCode": req.sourceCode,
            "selectedLine": req.selectedLine,
            "lineNumber": req.lineNumber,
            "stepNumber": req.stepNumber,
            "eventType": req.eventType,
            "evaluatedResult": req.evaluatedResult,
            "verifiedVariables": req.variables,
            "previousEvents": req.previousEvents[-5:],
            "studentDoubt": req.studentQuestion,
        }, ensure_ascii=False)
        try:
            llm_resp = await call_llm_json(sys_prompt, user_prompt)
            if llm_resp and "answer" in llm_resp:
                return {
                    **llm_resp,
                    "aiSource": f"LLM_{llm['provider'].upper()}",
                    "language": lang,
                }
        except Exception:
            # Fall back transparently to grounded rule engine
            pass

    fallback = answer_doubt_offline(
        student_question=req.studentQuestion,
        selected_line=req.selectedLine,
        line_number=req.lineNumber,
        step_number=req.stepNumber,
        variables=req.variables,
        event_type=req.eventType,
        evaluated_result=req.evaluatedResult,
        language=lang,
        original_question=req.originalQuestion or "",
    )
    return {
        **fallback,
        "aiSource": "TRACE_RULE_ENGINE",
        "language": lang,
    }


@app.post("/translate")
async def translate_steps(req: TranslateRequest):
    lang = "ta" if req.targetLanguage == "ta" else "en"
    return {
        "language": lang,
        "aiSource": "TRACE_RULE_ENGINE",
        "explanations": [
            {"step": s.get("step"), "line": s.get("line"), **explain_step(s, lang)}
            for s in req.steps
        ],
    }
