"""
Universal Java Story Blueprint Generator.

When a student pastes valid-syntax Java code that uses features outside the
deterministic subset interpreter (e.g., custom classes, recursion, HashMap,
ArrayList, LinkedList nodes, Trees, Scanner, try/catch), this module builds
a creative, honest line-by-line Golden Box story walkthrough.

IMPORTANT:
- Always tagged `traceSource = "STORY_BLUEPRINT_MODE"` so the UI transparently
  tells students it is a structural story walkthrough rather than executed memory.
- Never invents fake stdout values or pretends to have executed runtime loops.
- Still checks balanced braces/parentheses so obvious syntax mistakes remain errors.
"""

from __future__ import annotations

import re
from typing import Any, Dict, List, Optional


def _has_balanced_delimiters(source: str) -> Optional[str]:
    stack: List[tuple[str, int]] = []
    pairs = {")": "(", "}": "{", "]": "["}
    in_str = False
    in_char = False
    line = 1
    i = 0
    while i < len(source):
        ch = source[i]
        if ch == "\n":
            line += 1
        elif ch == "\\" and (in_str or in_char):
            i += 1
        elif ch == '"' and not in_char:
            in_str = not in_str
        elif ch == "'" and not in_str:
            in_char = not in_char
        elif not in_str and not in_char:
            if ch in ("(", "{", "["):
                stack.append((ch, line))
            elif ch in pairs:
                if not stack or stack[-1][0] != pairs[ch]:
                    return f"Unmatched closing '{ch}' on line {line}."
                stack.pop()
        i += 1
    if stack:
        op, ln = stack[-1]
        return f"Unclosed '{op}' opened on line {ln}."
    return None


def _looks_like_advanced_java(source: str) -> bool:
    patterns = [
        r"\bclass\s+\w+",
        r"\bstatic\s+\w+\s+\w+\s*\(",
        r"\bHashMap\b|\bArrayList\b|\bHashSet\b|\bTreeMap\b",
        r"\bScanner\b",
        r"\btry\s*\{|\bcatch\s*\(",
        r"\bStringBuilder\b",
        r"\bNode\b|\bTreeNode\b",
        r"\bArrays\.\w+",
        r"->",
        r"\bswitch\s*\(",
        r"\bdo\s*\{",
    ]
    return any(re.search(p, source) for p in patterns)


def build_story_blueprint(source: str) -> Optional[Dict[str, Any]]:
    """Return a structured Golden-Box Story Walkthrough if code is structurally valid advanced Java."""
    if not _looks_like_advanced_java(source):
        return None
    delim_err = _has_balanced_delimiters(source)
    if delim_err:
        return None

    lines = source.splitlines()
    steps: List[Dict[str, Any]] = []
    discovered_boxes: Dict[str, Any] = {}
    discovered_types: Dict[str, str] = {}

    for line_no, raw in enumerate(lines, start=1):
        stripped = raw.strip()
        if not stripped or stripped.startswith("//") or stripped.startswith("/*") or stripped.startswith("*") or stripped in ("{", "}", "};"):
            continue
        if stripped.startswith("import ") or stripped.startswith("package "):
            steps.append({
                "step": len(steps) + 1,
                "line": line_no,
                "codeLine": stripped,
                "event": "STORY_SUMMON_TOOLBOX",
                "expression": stripped,
                "evaluatedResult": "Blueprint imported",
                "pointerName": None,
                "pointerIndex": None,
                "targetName": None,
                "variables": dict(discovered_boxes),
                "variableTypes": dict(discovered_types),
                "changedVars": [],
                "conditionResult": None,
                "visualType": "story",
                "teacherEmotion": "happy",
                "stdoutSoFar": "",
                "extra": {
                    "storyBadge": "TOOLBOX UNLOCKED",
                    "storyTitleEn": "Chapter: Bringing In Helper Tools",
                    "storyTitleTa": "அத்தியாயம்: உதவி கருவிகளை அழைத்தல்",
                    "storyMode": True,
                },
            })
            continue

        # Class declaration
        m_cls = re.search(r"\bclass\s+(\w+)", stripped)
        if m_cls:
            cls_name = m_cls.group(1)
            discovered_boxes[f"Blueprint:{cls_name}"] = "📦 Class"
            discovered_types[f"Blueprint:{cls_name}"] = "blueprint"
            steps.append({
                "step": len(steps) + 1,
                "line": line_no,
                "codeLine": stripped,
                "event": "STORY_CLASS_BLUEPRINT",
                "expression": f"class {cls_name}",
                "evaluatedResult": f"Blueprint '{cls_name}' opened",
                "pointerName": None,
                "pointerIndex": None,
                "targetName": cls_name,
                "variables": dict(discovered_boxes),
                "variableTypes": dict(discovered_types),
                "changedVars": [f"Blueprint:{cls_name}"],
                "conditionResult": None,
                "visualType": "story",
                "teacherEmotion": "happy",
                "stdoutSoFar": "",
                "extra": {
                    "storyBadge": "WORLD BLUEPRINT",
                    "storyTitleEn": f"Building the '{cls_name}' Golden Blueprint",
                    "storyTitleTa": f"'{cls_name}' தங்க வரைபடத்தை உருவாக்குதல்",
                    "storyMode": True,
                },
            })
            continue

        # Method declaration
        m_meth = re.search(r"\b(public|private|protected|static|\s)+\s*([\w<>\[\]]+)\s+(\w+)\s*\(([^)]*)\)", stripped)
        if m_meth and not stripped.startswith(("if", "for", "while", "switch", "return")):
            ret_type, m_name, params = m_meth.group(2), m_meth.group(3), m_meth.group(4)
            steps.append({
                "step": len(steps) + 1,
                "line": line_no,
                "codeLine": stripped,
                "event": "STORY_METHOD_PORTAL",
                "expression": f"{m_name}({params})",
                "evaluatedResult": f"Returns {ret_type}",
                "pointerName": None,
                "pointerIndex": None,
                "targetName": m_name,
                "variables": dict(discovered_boxes),
                "variableTypes": dict(discovered_types),
                "changedVars": [],
                "conditionResult": None,
                "visualType": "story",
                "teacherEmotion": "explaining",
                "stdoutSoFar": "",
                "extra": {
                    "storyBadge": "ACTION PORTAL",
                    "storyTitleEn": f"Entering Story Room: {m_name}()",
                    "storyTitleTa": f"செயல் அறைக்குள் நுழைதல்: {m_name}()",
                    "storyMode": True,
                },
            })
            continue

        # Variable / Collection creation
        m_var = re.match(r"^(?:final\s+)?([\w<>\[\],\s]+?)\s+(\w+)\s*=\s*(.+?);$", stripped)
        if m_var:
            v_type, v_name, v_rhs = m_var.group(1).strip(), m_var.group(2).strip(), m_var.group(3).strip()
            discovered_boxes[v_name] = v_rhs[:26]
            discovered_types[v_name] = "golden_box" if any(k in v_type for k in ("int", "double", "String", "boolean", "Node", "Tree")) else "collection"
            is_arr_lit = v_rhs.startswith("{") and v_rhs.endswith("}")
            if is_arr_lit:
                items = [x.strip().strip('"') for x in v_rhs[1:-1].split(",") if x.strip()]
                discovered_boxes[v_name] = items
                discovered_types[v_name] = "array"
            steps.append({
                "step": len(steps) + 1,
                "line": line_no,
                "codeLine": stripped,
                "event": "ARRAY_INITIALIZED" if is_arr_lit else "VARIABLE_INITIALIZED",
                "expression": stripped,
                "evaluatedResult": f"Golden Box '{v_name}' ← {v_rhs[:28]}",
                "pointerName": None,
                "pointerIndex": None,
                "targetName": v_name,
                "variables": dict(discovered_boxes),
                "variableTypes": dict(discovered_types),
                "changedVars": [v_name],
                "conditionResult": None,
                "visualType": "array" if is_arr_lit else "story",
                "teacherEmotion": "happy",
                "stdoutSoFar": "",
                "extra": {
                    "storyBadge": "GOLDEN BOX CREATED",
                    "storyTitleEn": f"A Golden Box Named '{v_name}' Appears!",
                    "storyTitleTa": f"'{v_name}' என்ற தங்கப் பெட்டி உருவானது!",
                    "storyMode": True,
                    "newValue": v_rhs[:28],
                },
            })
            continue

        # Loop
        if stripped.startswith(("for ", "for(", "while ", "while(")):
            steps.append({
                "step": len(steps) + 1,
                "line": line_no,
                "codeLine": stripped,
                "event": "LOOP_ITERATION_START",
                "expression": stripped.rstrip("{").strip(),
                "evaluatedResult": "Repeats step-by-step",
                "pointerName": "loop",
                "pointerIndex": 0,
                "targetName": None,
                "variables": dict(discovered_boxes),
                "variableTypes": dict(discovered_types),
                "changedVars": [],
                "conditionResult": None,
                "visualType": "loop",
                "teacherEmotion": "explaining",
                "stdoutSoFar": "",
                "extra": {
                    "storyBadge": "REPEAT JOURNEY",
                    "storyTitleEn": "The Explorer Starts a Repeating Loop!",
                    "storyTitleTa": "மீண்டும் மீண்டும் செல்லும் Loop பயணம்!",
                    "storyMode": True,
                },
            })
            continue

        # Condition
        if stripped.startswith(("if ", "if(", "else if", "switch")):
            steps.append({
                "step": len(steps) + 1,
                "line": line_no,
                "codeLine": stripped,
                "event": "CONDITION_EVALUATED",
                "expression": stripped.rstrip("{").strip(),
                "evaluatedResult": "Decision Gate (true / false)",
                "pointerName": None,
                "pointerIndex": None,
                "targetName": None,
                "variables": dict(discovered_boxes),
                "variableTypes": dict(discovered_types),
                "changedVars": [],
                "conditionResult": None,
                "visualType": "condition",
                "teacherEmotion": "thinking",
                "stdoutSoFar": "",
                "extra": {
                    "storyBadge": "GOLDEN DECISION GATE",
                    "storyTitleEn": "A Fork in the Story Road!",
                    "storyTitleTa": "கதையின் முடிவு வாயில் (if நிபந்தனை)!",
                    "storyMode": True,
                },
            })
            continue

        # Print output
        if "System.out.print" in stripped:
            m_p = re.search(r"System\.out\.print(?:ln)?\((.*)\)", stripped)
            arg = m_p.group(1) if m_p else stripped
            steps.append({
                "step": len(steps) + 1,
                "line": line_no,
                "codeLine": stripped,
                "event": "OUTPUT_PRINTED",
                "expression": stripped,
                "evaluatedResult": f"Displays: {arg}",
                "pointerName": None,
                "pointerIndex": None,
                "targetName": None,
                "variables": dict(discovered_boxes),
                "variableTypes": dict(discovered_types),
                "changedVars": [],
                "conditionResult": None,
                "visualType": "output",
                "teacherEmotion": "celebrating",
                "stdoutSoFar": "",
                "extra": {
                    "storyBadge": "GRAND REVEAL",
                    "storyTitleEn": "The Golden Scroll Reveals the Output!",
                    "storyTitleTa": "வெளியீட்டைக் காட்டும் தங்கச் சுருள்!",
                    "printed": f"[Blueprint preview] {arg}",
                    "storyMode": True,
                },
            })
            continue

        # Return or general action
        ev = "STORY_RETURN_TREASURE" if stripped.startswith("return") else "STORY_ACTION_STEP"
        steps.append({
            "step": len(steps) + 1,
            "line": line_no,
            "codeLine": stripped,
            "event": ev,
            "expression": stripped,
            "evaluatedResult": "Walkthrough step (not executed)",
            "pointerName": None,
            "pointerIndex": None,
            "targetName": None,
            "variables": dict(discovered_boxes),
            "variableTypes": dict(discovered_types),
            "changedVars": [],
            "conditionResult": None,
            "visualType": "story",
            "teacherEmotion": "celebrating" if ev == "STORY_RETURN_TREASURE" else "explaining",
            "stdoutSoFar": "",
            "extra": {
                "storyBadge": "TREASURE RETURNED" if ev == "STORY_RETURN_TREASURE" else "STORY ACTION",
                "storyTitleEn": "Handing Back the Answer!" if ev == "STORY_RETURN_TREASURE" else f"Step on Line {line_no}",
                "storyTitleTa": "விடையைத் திருப்பி அனுப்புதல்!" if ev == "STORY_RETURN_TREASURE" else f"வரி {line_no}-இன் செயல்பாடு",
                "storyMode": True,
            },
        })

    if not steps:
        return None

    return {
        "steps": steps[:120],
        "traceSource": "STORY_BLUEPRINT_MODE",
        "note": (
            "This Java program uses advanced features outside the local subset interpreter "
            "(such as custom classes, recursion, collections, or I/O). CodeViz built an honest "
            "Golden Box Story Blueprint walkthrough so you can still learn every line visually. "
            "Run with JDK/Docker for live memory execution values."
        ),
    }
