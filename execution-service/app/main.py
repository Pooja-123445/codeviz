"""
CodeViz Execution Service (FastAPI on port 8002).

Supports three transparent execution modes:
1. LOCAL_JDK   - Uses local `javac` + `java` inside a restricted temp directory (timeout, output cap).
2. JAVA_SUBSET_INTERPRETER - Deterministic AST parser & execution tracer when JDK/Docker is unavailable.
Every response explicitly returns `traceSource` so the frontend never misleads the student.
"""

from __future__ import annotations

import os
import re
import shutil
import subprocess
import tempfile
import time
from typing import Any, Dict, List, Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.java_subset_tracer import JavaSubsetTracer, detect_static_issues, estimate_complexity, run_test_cases
from app.story_blueprint import build_story_blueprint
from app.program_analyzer import analyze_program_intent

app = FastAPI(title="CodeViz Execution Service", version="1.0.0")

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

EXECUTION_TIMEOUT_SEC = max(float(os.getenv("EXECUTION_TIMEOUT_MS", "12000")) / 1000.0, 10.0)
MAX_OUTPUT_BYTES = int(os.getenv("EXECUTION_MAX_OUTPUT_BYTES", "16384"))


def _has_jdk() -> bool:
    return shutil.which("javac") is not None and shutil.which("java") is not None


class TestCaseIn(BaseModel):
    label: str
    caseType: str = "NORMAL"
    inputData: str = ""
    expectedOutput: str = ""
    overrides: Optional[Dict[str, Any]] = None


class ExecuteRequest(BaseModel):
    sourceCode: str = Field(..., min_length=1, max_length=25000)
    questionText: Optional[str] = None
    testCases: Optional[List[TestCaseIn]] = None
    preferJdk: bool = True


def _friendly_compiler_hint(msg: str) -> str:
    low = msg.lower()
    if "';' expected" in low:
        return "Every Java statement must end with a semicolon (;). Check the end of this line or the line right above it."
    if "cannot find symbol" in low:
        return "Java doesn't recognize this variable or method name. Check spelling, capitalization (Java is case-sensitive!), or declare the variable first."
    if "reached end of file while parsing" in low:
        return "You are likely missing a closing curly brace '}' for a class, method, or loop."
    if "incompatible types" in low:
        return "The value you are assigning doesn't match the variable's declared type (for example, putting text into an int)."
    if "')' expected" in low or "'(' expected" in low:
        return "Check your parentheses () in this if/for/method call — one may be missing or mismatched."
    return "Inspect this line carefully for typos, missing semicolons, or mismatched brackets."


def _parse_javac_errors(stderr: str) -> List[Dict[str, Any]]:
    issues = []
    for line in stderr.splitlines():
        m = re.search(r"\w+\.java:(\d+):\s*error:\s*(.+)", line)
        if m:
            msg = m.group(2).strip()
            issues.append({
                "category": "CONFIRMED_COMPILER_ERROR",
                "severity": "error",
                "line": int(m.group(1)),
                "message": msg,
                "suggestion": _friendly_compiler_hint(msg),
            })
    if not issues and stderr.strip():
        issues.append({
            "category": "CONFIRMED_COMPILER_ERROR",
            "severity": "error",
            "line": 1,
            "message": stderr.strip()[:400],
            "suggestion": "Review your Java class structure and syntax.",
        })
    return issues


def _detect_java_class_name(source_code: str) -> str:
    m_pub = re.search(r"\bpublic\s+class\s+([A-Za-z_]\w*)", source_code)
    if m_pub:
        return m_pub.group(1)
    m_cls = re.search(r"\bclass\s+([A-Za-z_]\w*)", source_code)
    if m_cls:
        return m_cls.group(1)
    return "Main"


def _run_with_local_jdk(source_code: str) -> Dict[str, Any]:
    tmp_dir = tempfile.mkdtemp(prefix="codeviz_jdk_")
    try:
        wrapped = source_code
        if "class " not in source_code:
            wrapped = f"public class Main {{\n    public static void main(String[] args) {{\n{source_code}\n    }}\n}}"
        class_name = _detect_java_class_name(wrapped)
        java_filename = f"{class_name}.java"
        java_file = os.path.join(tmp_dir, java_filename)
        with open(java_file, "w", encoding="utf-8") as f:
            f.write(wrapped)

        t0 = time.perf_counter()
        comp = subprocess.run(
            ["javac", java_filename],
            cwd=tmp_dir,
            capture_output=True,
            text=True,
            timeout=15.0,
        )
        if comp.returncode != 0:
            return {
                "compilationSuccess": False,
                "runtimeSuccess": False,
                "stdout": "",
                "stderr": comp.stderr[:MAX_OUTPUT_BYTES],
                "exitCode": comp.returncode,
                "executionTimeMs": int((time.perf_counter() - t0) * 1000),
                "issues": _parse_javac_errors(comp.stderr) + detect_static_issues(source_code),
                "traceSource": "LOCAL_JDK",
            }

        run_proc = subprocess.run(
            ["java", "-Xmx128m", "-XX:TieredStopAtLevel=1", "-XX:ActiveProcessorCount=1", class_name],
            cwd=tmp_dir,
            capture_output=True,
            text=True,
            timeout=EXECUTION_TIMEOUT_SEC,
        )
        elapsed_ms = int((time.perf_counter() - t0) * 1000)
        return {
            "compilationSuccess": True,
            "runtimeSuccess": run_proc.returncode == 0,
            "stdout": run_proc.stdout[:MAX_OUTPUT_BYTES],
            "stderr": run_proc.stderr[:MAX_OUTPUT_BYTES],
            "exitCode": run_proc.returncode,
            "executionTimeMs": elapsed_ms,
            "issues": detect_static_issues(source_code),
            "traceSource": "LOCAL_JDK",
        }
    except subprocess.TimeoutExpired:
        return {
            "compilationSuccess": True,
            "runtimeSuccess": False,
            "stdout": "",
            "stderr": f"Execution timed out after {EXECUTION_TIMEOUT_SEC:.1f}s (possible infinite loop).",
            "exitCode": 124,
            "executionTimeMs": int(EXECUTION_TIMEOUT_SEC * 1000),
            "issues": [{
                "category": "CONFIRMED_RUNTIME_ERROR",
                "severity": "error",
                "line": 1,
                "message": "Execution timed out (possible infinite loop).",
                "suggestion": "Verify your loop termination condition updates properly on every iteration.",
            }],
            "traceSource": "LOCAL_JDK",
        }
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


def _auto_infer_test_cases(source_code: str, question_text: Optional[str]) -> List[Dict[str, Any]]:
    """Build helpful edge-case tests when evaluating well-known problems like max-in-array."""
    q = (question_text or "").lower()
    if "max" in q and re.search(r"int\[\]\s+arr\s*=", source_code):
        return [
            {
                "label": "Normal positive array",
                "caseType": "NORMAL",
                "inputData": "arr = [3, 8, 2, 5]",
                "expectedOutput": "8",
                "overrides": {"arr": [3, 8, 2, 5]},
            },
            {
                "label": "All negative numbers (edge case)",
                "caseType": "EDGE",
                "inputData": "arr = [-10, -3, -7]",
                "expectedOutput": "-3",
                "overrides": {"arr": [-10, -3, -7]},
            },
            {
                "label": "Single element (boundary)",
                "caseType": "BOUNDARY",
                "inputData": "arr = [42]",
                "expectedOutput": "42",
                "overrides": {"arr": [42]},
            },
            {
                "label": "Duplicate maximums",
                "caseType": "DUPLICATE",
                "inputData": "arr = [5, 9, 9, 2]",
                "expectedOutput": "9",
                "overrides": {"arr": [5, 9, 9, 2]},
            },
        ]
    return []


@app.api_route("/", methods=["GET", "HEAD"])
def root():
    return {
        "status": "ok",
        "service": "codeviz-execution-service",
        "health": "/health",
        "jdkAvailable": _has_jdk(),
    }


@app.get("/health")
def health():
    jdk = _has_jdk()
    return {
        "status": "ok",
        "service": "codeviz-execution-service",
        "jdkAvailable": jdk,
        "activeMode": "LOCAL_JDK" if jdk else "JAVA_SUBSET_INTERPRETER",
        "dockerNote": "Isolated Docker worker image is defined in execution-service/Dockerfile.",
    }


@app.post("/execute")
def execute_code(req: ExecuteRequest):
    t0 = time.perf_counter()
    jdk_available = _has_jdk()
    jdk_result: Optional[Dict[str, Any]] = None

    # Always attempt deterministic subset trace so the Classroom gets real step-by-step events
    tracer = JavaSubsetTracer(req.sourceCode)
    trace_res = tracer.run()
    story_note: Optional[str] = None
    active_steps = trace_res["steps"] if trace_res["compilationSuccess"] else []

    # If JDK is available on host, run real javac/java as authoritative compilation + stdout verification
    if req.preferJdk and jdk_available:
        jdk_result = _run_with_local_jdk(req.sourceCode)
        compilation_success = jdk_result["compilationSuccess"]
        runtime_success = jdk_result["runtimeSuccess"]
        stdout = jdk_result["stdout"]
        stderr = jdk_result["stderr"]
        exit_code = jdk_result["exitCode"]
        issues = jdk_result["issues"]
        trace_source = "LOCAL_JDK_WITH_AST_TRACE"
        subset_failed_unsupported = (
            not trace_res["runtimeSuccess"]
            and "Unsupported" in (trace_res.get("stderr") or "")
        )
        if compilation_success and (not active_steps or subset_failed_unsupported):
            bp = build_story_blueprint(req.sourceCode)
            if bp:
                active_steps = bp["steps"]
                story_note = bp["note"]
                trace_source = "LOCAL_JDK_WITH_STORY_BLUEPRINT"
    else:
        compilation_success = trace_res["compilationSuccess"]
        runtime_success = trace_res["runtimeSuccess"]
        stdout = trace_res["stdout"]
        stderr = trace_res["stderr"]
        exit_code = trace_res["exitCode"]
        issues = trace_res["issues"]
        trace_source = trace_res["traceSource"]

        # For valid-syntax advanced Java (e.g., Trees, Linked Lists, HashMap, Recursion),
        # build an honest Golden Box Story Blueprint instead of dead-ending the student!
        if not compilation_success or (not runtime_success and "Unsupported" in stderr):
            bp = build_story_blueprint(req.sourceCode)
            if bp:
                compilation_success = True
                runtime_success = True
                stderr = ""
                exit_code = 0
                active_steps = bp["steps"]
                trace_source = bp["traceSource"]
                story_note = bp["note"]
                issues = detect_static_issues(req.sourceCode) + [{
                    "category": "AI_SUGGESTION",
                    "severity": "info",
                    "line": 1,
                    "message": "Golden Box Story Blueprint Mode: structural walkthrough for advanced Java features.",
                    "suggestion": "Start with JDK/Docker for live runtime execution values.",
                }]

    tc_list = [tc.model_dump() for tc in req.testCases] if req.testCases else _auto_infer_test_cases(req.sourceCode, req.questionText)
    test_results = run_test_cases(req.sourceCode, tc_list) if (tc_list and compilation_success and trace_source != "STORY_BLUEPRINT_MODE") else []

    for tr in test_results:
        if not tr["passed"]:
            issues.append({
                "category": "FAILED_TEST_CASE",
                "severity": "warning",
                "line": 1,
                "message": f"Test '{tr['label']}' failed: expected '{tr['expectedOutput']}', got '{tr['actualOutput'] or tr['errorMessage']}'.",
                "suggestion": "Check how your code initializes variables and handles boundary inputs like negative numbers.",
            })

    elapsed_ms = int((time.perf_counter() - t0) * 1000)
    detected_program = analyze_program_intent(req.sourceCode, req.questionText or "")

    return {
        "compilationSuccess": compilation_success,
        "runtimeSuccess": runtime_success,
        "stdout": stdout,
        "stderr": stderr,
        "exitCode": exit_code,
        "executionTimeMs": elapsed_ms,
        "complexity": estimate_complexity(req.sourceCode),
        "issues": issues,
        "testResults": test_results,
        "steps": active_steps,
        "totalSteps": len(active_steps),
        "traceSource": trace_source,
        "storyNote": story_note,
        "detectedProgram": detected_program,
        "jdkAvailable": jdk_available,
    }
