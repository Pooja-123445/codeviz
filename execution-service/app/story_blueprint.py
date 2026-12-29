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

import copy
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

        # Check pop/poll/remove BEFORE generic var declaration so `int top = stack.pop();` animates the pop!
        m_pop = re.match(r"^(?:[\w<>]+\s+(\w+)\s*=\s*)?(\w+)\.pop\(\)\s*;", stripped)
        if m_pop:
            assign_var, t_name = m_pop.group(1), m_pop.group(2)
            lst = discovered_boxes.get(t_name)
            popped = lst.pop() if isinstance(lst, list) and lst else "top"
            discovered_types[t_name] = "stack"
            changed = [t_name]
            if assign_var:
                discovered_boxes[assign_var] = popped
                discovered_types[assign_var] = "int"
                changed.append(assign_var)
            steps.append({
                "step": len(steps) + 1,
                "line": line_no,
                "codeLine": stripped,
                "event": "STACK_POP",
                "expression": stripped,
                "evaluatedResult": f"Popped {popped} from top",
                "pointerName": None,
                "pointerIndex": None,
                "targetName": t_name,
                "variables": copy.deepcopy(discovered_boxes),
                "variableTypes": dict(discovered_types),
                "changedVars": changed,
                "conditionResult": None,
                "visualType": "stack",
                "teacherEmotion": "surprised",
                "stdoutSoFar": "",
                "extra": {
                    "value": popped,
                    "storyBadge": "STACK POP ↓",
                    "storyTitleEn": f"Popping '{popped}' off the Top of '{t_name}' (LIFO)!",
                    "storyTitleTa": f"'{t_name}' Stack-இன் மேலிருந்து '{popped}' வெளியே எடுக்கப்படுகிறது!",
                    "storyMode": True,
                },
            })
            continue

        m_deq = re.match(r"^(?:[\w<>]+\s+(\w+)\s*=\s*)?(\w+)\.(?:poll|remove)\(\)\s*;", stripped)
        if m_deq:
            assign_var, t_name = m_deq.group(1), m_deq.group(2)
            lst = discovered_boxes.get(t_name)
            removed = lst.pop(0) if isinstance(lst, list) and lst else "front"
            discovered_types[t_name] = "queue"
            changed = [t_name]
            if assign_var:
                discovered_boxes[assign_var] = removed
                discovered_types[assign_var] = "int"
                changed.append(assign_var)
            steps.append({
                "step": len(steps) + 1,
                "line": line_no,
                "codeLine": stripped,
                "event": "QUEUE_DEQUEUE",
                "expression": stripped,
                "evaluatedResult": f"Removed {removed} from front",
                "pointerName": None,
                "pointerIndex": None,
                "targetName": t_name,
                "variables": copy.deepcopy(discovered_boxes),
                "variableTypes": dict(discovered_types),
                "changedVars": changed,
                "conditionResult": None,
                "visualType": "queue",
                "teacherEmotion": "surprised",
                "stdoutSoFar": "",
                "extra": {
                    "value": removed,
                    "storyBadge": "SERVED FROM FRONT ←",
                    "storyTitleEn": f"Serving '{removed}' from the Front of '{t_name}' (FIFO)!",
                    "storyTitleTa": f"'{t_name}' வரிசையின் முன்புறத்திலிருந்து '{removed}' செல்கிறது!",
                    "storyMode": True,
                },
            })
            continue

        # Variable / Collection creation
        m_var = re.match(r"^(?:final\s+)?([\w<>\[\],\s]+?)\s+(\w+)\s*=\s*(.+?);$", stripped)
        if m_var:
            v_type, v_name, v_rhs = m_var.group(1).strip(), m_var.group(2).strip(), m_var.group(3).strip()
            is_stack = "Stack<" in v_type or "new Stack" in v_rhs
            is_queue = "Queue<" in v_type or "LinkedList<" in v_type or "ArrayDeque<" in v_type
            is_map = "Map<" in v_type or "new HashMap" in v_rhs
            is_set = "Set<" in v_type or "new HashSet" in v_rhs
            is_arr_lit = v_rhs.startswith("{") and v_rhs.endswith("}")

            ev_type = "VARIABLE_INITIALIZED"
            vis_type = "variable"
            badge = "BOX CREATED"
            title_en = f"A Box Named '{v_name}' Appears!"
            title_ta = f"'{v_name}' என்ற பெட்டி உருவானது!"

            if is_stack:
                discovered_boxes[v_name] = []
                discovered_types[v_name] = "stack"
                ev_type = "STACK_INITIALIZED"
                vis_type = "stack"
                badge = "STACK TOWER READY"
                title_en = f"LIFO Stack Tower '{v_name}' Is Ready!"
                title_ta = f"LIFO Stack கோபுரம் '{v_name}' தயாரானது!"
            elif is_queue:
                discovered_boxes[v_name] = []
                discovered_types[v_name] = "queue"
                ev_type = "QUEUE_INITIALIZED"
                vis_type = "queue"
                badge = "QUEUE LINE READY"
                title_en = f"FIFO Queue Line '{v_name}' Is Ready!"
                title_ta = f"FIFO Queue வரிசை '{v_name}' தயாரானது!"
            elif is_map:
                discovered_boxes[v_name] = []
                discovered_types[v_name] = "hashmap"
                vis_type = "hashmap"
                badge = "HASHMAP READY"
                title_en = f"Key-Value HashMap '{v_name}' Opens!"
                title_ta = f"Key-Value HashMap '{v_name}' திறந்தது!"
            elif is_set:
                discovered_boxes[v_name] = []
                discovered_types[v_name] = "hashset"
                vis_type = "hashset"
                badge = "HASHSET READY"
                title_en = f"Unique HashSet '{v_name}' Opens!"
                title_ta = f"தனித்துவமான HashSet '{v_name}' திறந்தது!"
            elif is_arr_lit:
                items = [x.strip().strip('"') for x in v_rhs[1:-1].split(",") if x.strip()]
                discovered_boxes[v_name] = items
                discovered_types[v_name] = "array"
                ev_type = "ARRAY_INITIALIZED"
                vis_type = "array"
                badge = "ARRAY ROW CREATED"
                title_en = f"Numbered Array Row '{v_name}' Appears!"
                title_ta = f"எண்ணிட்ட Array வரிசை '{v_name}' உருவானது!"
            else:
                discovered_boxes[v_name] = v_rhs[:26]
                discovered_types[v_name] = v_type.split("<")[0].strip()

            steps.append({
                "step": len(steps) + 1,
                "line": line_no,
                "codeLine": stripped,
                "event": ev_type,
                "expression": stripped,
                "evaluatedResult": f"Created '{v_name}'" + ("" if (is_stack or is_queue or is_map or is_set) else f" ← {v_rhs[:28]}"),
                "pointerName": None,
                "pointerIndex": None,
                "targetName": v_name,
                "variables": copy.deepcopy(discovered_boxes),
                "variableTypes": dict(discovered_types),
                "changedVars": [v_name],
                "conditionResult": None,
                "visualType": vis_type,
                "teacherEmotion": "happy",
                "stdoutSoFar": "",
                "extra": {
                    "storyBadge": badge,
                    "storyTitleEn": title_en,
                    "storyTitleTa": title_ta,
                    "storyMode": True,
                    "newValue": v_rhs[:28],
                },
            })
            continue

        # Live Stack / Queue / HashMap / HashSet visual operations!
        m_push = re.match(r"^(\w+)\.push\(([^)]*)\)\s*;", stripped)
        if m_push:
            t_name, val = m_push.group(1), m_push.group(2).strip().strip('"')
            discovered_boxes.setdefault(t_name, [])
            if not isinstance(discovered_boxes[t_name], list):
                discovered_boxes[t_name] = []
            discovered_boxes[t_name].append(val)
            discovered_types[t_name] = "stack"
            steps.append({
                "step": len(steps) + 1,
                "line": line_no,
                "codeLine": stripped,
                "event": "STACK_PUSH",
                "expression": stripped,
                "evaluatedResult": f"Pushed {val} onto top",
                "pointerName": None,
                "pointerIndex": None,
                "targetName": t_name,
                "variables": copy.deepcopy(discovered_boxes),
                "variableTypes": dict(discovered_types),
                "changedVars": [t_name],
                "conditionResult": None,
                "visualType": "stack",
                "teacherEmotion": "happy",
                "stdoutSoFar": "",
                "extra": {
                    "value": val,
                    "storyBadge": "STACK PUSH ↑",
                    "storyTitleEn": f"Pushing '{val}' onto the Top of '{t_name}'!",
                    "storyTitleTa": f"'{t_name}' Stack-இன் மேலே '{val}' சேர்க்கப்படுகிறது!",
                    "storyMode": True,
                },
            })
            continue

        m_enq = re.match(r"^(\w+)\.(?:offer|add)\(([^)]*)\)\s*;", stripped)
        if m_enq:
            t_name, val = m_enq.group(1), m_enq.group(2).strip().strip('"')
            discovered_boxes.setdefault(t_name, [])
            if not isinstance(discovered_boxes[t_name], list):
                discovered_boxes[t_name] = []
            discovered_boxes[t_name].append(val)
            kind = discovered_types.get(t_name, "queue")
            if kind not in ("queue", "hashset", "array"):
                discovered_types[t_name] = "queue"
            steps.append({
                "step": len(steps) + 1,
                "line": line_no,
                "codeLine": stripped,
                "event": "QUEUE_ENQUEUE",
                "expression": stripped,
                "evaluatedResult": f"Added {val}",
                "pointerName": None,
                "pointerIndex": None,
                "targetName": t_name,
                "variables": copy.deepcopy(discovered_boxes),
                "variableTypes": dict(discovered_types),
                "changedVars": [t_name],
                "conditionResult": None,
                "visualType": discovered_types[t_name],
                "teacherEmotion": "happy",
                "stdoutSoFar": "",
                "extra": {
                    "value": val,
                    "storyBadge": "ADDED TO LINE →",
                    "storyTitleEn": f"Adding '{val}' to '{t_name}'!",
                    "storyTitleTa": f"'{t_name}'-இல் '{val}' சேர்க்கப்படுகிறது!",
                    "storyMode": True,
                },
            })
            continue

        m_put = re.match(r"^(\w+)\.put\(([^,]+),\s*([^)]+)\)\s*;", stripped)
        if m_put:
            t_name, k_val, v_val = m_put.group(1), m_put.group(2).strip(), m_put.group(3).strip()
            discovered_boxes.setdefault(t_name, [])
            if not isinstance(discovered_boxes[t_name], list):
                discovered_boxes[t_name] = []
            entry = f"{k_val} → {v_val}"
            discovered_boxes[t_name].append(entry)
            discovered_types[t_name] = "hashmap"
            steps.append({
                "step": len(steps) + 1,
                "line": line_no,
                "codeLine": stripped,
                "event": "VARIABLE_UPDATED",
                "expression": stripped,
                "evaluatedResult": f"Stored ({k_val} → {v_val})",
                "pointerName": None,
                "pointerIndex": None,
                "targetName": t_name,
                "variables": copy.deepcopy(discovered_boxes),
                "variableTypes": dict(discovered_types),
                "changedVars": [t_name],
                "conditionResult": None,
                "visualType": "hashmap",
                "teacherEmotion": "happy",
                "stdoutSoFar": "",
                "extra": {
                    "storyBadge": "KEY → VALUE STORED",
                    "storyTitleEn": f"Storing '{k_val} → {v_val}' Inside HashMap '{t_name}'!",
                    "storyTitleTa": f"'{t_name}' HashMap-இல் '{k_val} → {v_val}' சேமிக்கப்படுகிறது!",
                    "storyMode": True,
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
