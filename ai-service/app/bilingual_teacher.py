"""
Deterministic, execution-trace-grounded bilingual teacher (English + conversational Tamil).

Never invents variable values or execution order — every explanation is constructed
directly from the verified execution step payload provided by the execution engine.
Used both as the default offline mode (when LLM_PROVIDER=none) and as a fallback if
the configured LLM API fails or is unreachable.
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional


def _fmt_vars(variables: Dict[str, Any]) -> str:
    if not variables:
        return "none yet"
    return ", ".join(f"{k} = {v}" for k, v in variables.items())


def _enrich_step_pedagogy(
    base: Dict[str, str],
    step: Dict[str, Any],
    language: str,
) -> Dict[str, str]:
    """Attach Theory, Practical, and Purpose ('use of this step') without duplicating per-event code."""
    event = step.get("event", "")
    expr = step.get("expression", "")
    result = step.get("evaluatedResult") or ""
    line = step.get("line", 1)
    variables = step.get("variables") or {}
    target = step.get("targetName") or ""
    ptr_idx = step.get("pointerIndex")
    cond_res = step.get("conditionResult")
    vars_str = _fmt_vars(variables)

    if language == "ta":
        theory_map = {
            "ARRAY_INITIALIZED": "Array என்பது ஒரே வகை எண்களை தொடர்ச்சியான index-களில் (0, 1, 2...) சேமிக்கும் அமைப்பு.",
            "VARIABLE_INITIALIZED": "Variable declaration என்பது memory-இல் ஒரு பெயரிட்ட பெட்டியை உருவாக்கி ஆரம்ப மதிப்பை வைப்பதாகும்.",
            "VARIABLE_UPDATED": "Assignment (=) என்பது பெட்டியில் இருந்த பழைய மதிப்பை நீக்கி புதிய மதிப்பைச் சேமிக்கும் செயல்.",
            "ARRAY_UPDATED": "Array element update என்பது குறிப்பிட்ட index பெட்டியில் மட்டும் மதிப்பை மாற்றும்.",
            "LOOP_ITERATION_START": "Loop traversal ஒவ்வொரு index-ஆக சென்று எல்லா உறுப்புகளையும் சோதிக்க உதவுகிறது.",
            "LOOP_COMPLETED": "Loop condition FALSE ஆனவுடன் loop பாதுகாப்பாக நிறுத்தப்படும்.",
            "CONDITION_EVALUATED": "Conditional branching (if) ஒரு நிபந்தனை TRUE-ஆ FALSE-ஆ என சோதித்து பாதையைத் தேர்ந்தெடுக்கிறது.",
            "STACK_INITIALIZED": "Stack என்பது LIFO (கடைசியில் வைத்தது முதலில் வெளியே) தரவு அமைப்பு.",
            "STACK_PUSH": "Push செயல் Stack-இன் உச்சியில் புதிய உறுப்பைச் சேர்க்கிறது.",
            "STACK_POP": "Pop செயல் Stack-இன் உச்சியில் உள்ள உறுப்பை வெளியே எடுக்கிறது.",
            "QUEUE_INITIALIZED": "Queue என்பது FIFO (முதலில் வந்தது முதலில் செல்லும்) தரவு அமைப்பு.",
            "QUEUE_ENQUEUE": "Enqueue வரிசையின் பின்புறத்தில் புதிய உறுப்பைச் சேர்க்கிறது.",
            "QUEUE_DEQUEUE": "Dequeue வரிசையின் முன்புறத்தில் உள்ள உறுப்பை வெளியே எடுக்கிறது.",
            "OUTPUT_PRINTED": "Standard output (System.out) நிரலின் முடிவை பயனருக்குக் காட்டுகிறது.",
            "EXCEPTION_RAISED": "Runtime exception என்பது நிரல் ஓடும்போது ஏற்படும் எதிர்பாராத பிழை.",
        }
        purpose_map = {
            "ARRAY_INITIALIZED": "எல்லா உள்ளீட்டு எண்களையும் ஒரே வரிசையில் வைத்து ஒவ்வொன்றாகப் பார்க்க இது பயன்படுகிறது.",
            "VARIABLE_INITIALIZED": f"நிரல் முழுவதும் '{target}' மதிப்பைக் கண்காணிக்க இந்த ஆரம்பப் பெட்டி தேவை.",
            "VARIABLE_UPDATED": f"புதிய கணக்கீட்டின் படி '{target}'-ஐ புதுப்பிக்கிறோம் — இதனால் விடை துல்லியமாக இருக்கும்.",
            "LOOP_ITERATION_START": f"தற்போது index {ptr_idx if ptr_idx is not None else ''}-ஐ சோதிப்பதன் மூலம் எந்த உறுப்பும் விடுபடாமல் பார்க்கிறோம்.",
            "CONDITION_EVALUATED": "சரியான எண்களை மட்டும் தேர்ந்தெடுத்து மாற்றம் செய்ய இந்த முடிவு வாயில் பயன்படுகிறது.",
            "OUTPUT_PRINTED": "கணக்கீடு முடிந்த இறுதி விடையை மாணவருக்குக் காட்ட இது பயன்படுகிறது.",
        }
        practical = f"வரி {line}: `{expr}` இயங்கியது" + (f" → விடை: {result}" if result else "") + f" | Memory: {vars_str}"
        return {
            **base,
            "theory": theory_map.get(event, "Java நிரல் வரிசைப்படி (top-to-bottom) ஒவ்வொரு வரியாக இயங்குகிறது."),
            "practical": practical,
            "purpose": purpose_map.get(event, "இந்தப் படி நிரலின் அடுத்த நிலையை பாதுகாப்பாக உருவாக்க உதவுகிறது."),
        }

    theory_map_en = {
        "ARRAY_INITIALIZED": "An array stores multiple values of the same type in contiguous, zero-indexed memory boxes (0, 1, 2...).",
        "VARIABLE_INITIALIZED": "Variable initialization allocates a named memory box and assigns its starting value.",
        "VARIABLE_UPDATED": "Reassignment (= or ++) overwrites the previous value inside a memory box with a newly computed one.",
        "ARRAY_UPDATED": "Indexed array assignment modifies only the box at the specified index in O(1) time.",
        "LOOP_ITERATION_START": "Iteration repeats a block of code systematically across elements while the loop guard remains TRUE.",
        "LOOP_COMPLETED": "Loop termination occurs the moment the guard condition evaluates to FALSE, preventing infinite execution.",
        "CONDITION_EVALUATED": "Conditional branching (if) evaluates a boolean expression to choose between executing or skipping a block.",
        "STACK_INITIALIZED": "A Stack is a LIFO (Last-In, First-Out) structure where insertions and removals happen at the top.",
        "STACK_PUSH": "Push places a new item onto the top of the stack in O(1) time.",
        "STACK_POP": "Pop removes and returns the most recently pushed item from the top of the stack.",
        "QUEUE_INITIALIZED": "A Queue is a FIFO (First-In, First-Out) structure where items enter at the rear and leave from the front.",
        "QUEUE_ENQUEUE": "Enqueue appends a new element to the back of the queue.",
        "QUEUE_DEQUEUE": "Dequeue removes and returns the element waiting at the front of the queue.",
        "OUTPUT_PRINTED": "System.out sends formatted text from memory to the console output stream.",
        "EXCEPTION_RAISED": "A runtime exception interrupts normal execution when an illegal operation (like out-of-bounds access) occurs.",
    }
    purpose_map_en = {
        "ARRAY_INITIALIZED": "We need all input values lined up in numbered boxes so our loop can visit each one in order.",
        "VARIABLE_INITIALIZED": f"Creates '{target}' as a tracker box so we can remember our progress across steps.",
        "VARIABLE_UPDATED": (
            f"Updates '{target}' right now so we never lose the latest champion/counter as we move forward."
            if target else "Advances our tracked state to the next step."
        ),
        "LOOP_ITERATION_START": (
            f"Traversing to box [{ptr_idx}] ensures every single element gets inspected without skipping."
            if ptr_idx is not None else "Repeats the check cleanly for the next iteration."
        ),
        "LOOP_COMPLETED": "Signals that traversal is finished so we can move on to printing or returning the final answer.",
        "CONDITION_EVALUATED": (
            "The condition passed (TRUE), so we are allowed to update our answer!"
            if cond_res is True else
            "The condition was FALSE, protecting our existing value from being overwritten by a worse one."
            if cond_res is False else
            "Checks which branch of the program should run next."
        ),
        "OUTPUT_PRINTED": "Reveals the final computed result on screen so the user can verify the program's answer.",
    }
    practical = f"Line {line}: `{expr}`" + (f" → {result}" if result else "") + f" | Memory: {vars_str}"
    return {
        **base,
        "theory": theory_map_en.get(event, "Java executes statements sequentially unless a loop, condition, or method redirects control."),
        "practical": practical,
        "purpose": purpose_map_en.get(event, "Moves the program one verified step closer to the final solution."),
    }


def explain_step(step: Dict[str, Any], language: str = "en") -> Dict[str, str]:
    return _enrich_step_pedagogy(_explain_step_core(step, language), step, language)


def _fmt_pointer_snapshot(extra: Dict[str, Any]) -> str:
    ptrs = extra.get("activePointers") or {}
    if not ptrs:
        return ""
    parts = []
    for name, info in ptrs.items():
        idx = info.get("index")
        target = info.get("target", "arr")
        elem = info.get("element")
        if info.get("inBounds") and elem is not None:
            parts.append(f"{name}={idx} ({target}[{idx}]={elem})")
        else:
            parts.append(f"{name}={idx} (out of bounds)")
    return ", ".join(parts)


def _explain_step_core(step: Dict[str, Any], language: str = "en") -> Dict[str, str]:
    event = step.get("event", "")
    expr = step.get("expression", "")
    result = step.get("evaluatedResult") or ""
    line = step.get("line", 1)
    variables = step.get("variables") or {}
    target = step.get("targetName") or ""
    ptr_idx = step.get("pointerIndex")
    cond_res = step.get("conditionResult")
    extra = step.get("extra") or {}
    breakdown = extra.get("breakdown") or {}
    loop_info = extra.get("loopAnalysis") or {}
    dec_info = extra.get("decisionAnalysis") or {}
    ptr_summary = _fmt_pointer_snapshot(extra)

    if language == "ta":
        if event == "ARRAY_INITIALIZED":
            val = variables.get(target, [])
            return {
                "explanation": (
                    f"வரி {line}-இல் '{target}' என்ற array உருவாக்கப்படுகிறது. "
                    f"இதில் {len(val)} பெட்டிகள் (0 முதல் {max(0, len(val)-1)} வரை index) உள்ளன: {val}."
                ),
                "tip": "Java-வில் array index எப்போதும் 0-இல் இருந்து தொடங்கும்!",
                "emotion": "happy",
            }
        if event == "VARIABLE_INITIALIZED":
            val = variables.get(target, result)
            bd_note = ""
            if breakdown.get("formula"):
                bd_note = f" கணக்கீடு: {breakdown['formula']}."
            if breakdown.get("originNote"):
                bd_note += f" ({breakdown['originNote']})"
            return {
                "explanation": (
                    f"வரி {line}-இல் '{target}' என்ற variable box உருவாக்கி, அதில் {val} என்ற மதிப்பை சேமிக்கிறோம்.{bd_note}"
                ),
                "tip": ptr_summary or "ஒரு variable என்பது பெயர் கொண்ட சிறிய storage box போல நினைத்துக் கொள்ளுங்கள்.",
                "emotion": "explaining",
            }
        if event == "VARIABLE_UPDATED":
            old_v = extra.get("oldValue")
            new_v = extra.get("newValue", variables.get(target))
            if "++" in expr or "--" in expr:
                dest_note = f" {breakdown['originNote']}" if breakdown.get("originNote") else ""
                return {
                    "explanation": f"வரி {line}-இல் '{target}' மதிப்பு {old_v}-இலிருந்து {new_v}-ஆக நகர்கிறது ({result}).{dest_note}",
                    "tip": f"Pointers: {ptr_summary}" if ptr_summary else f"தற்போதைய மதிப்பு: {target} = {variables.get(target)}.",
                    "emotion": "explaining",
                }
            bd_formula = f" ({breakdown['formula']})" if breakdown.get("formula") else ""
            return {
                "explanation": (
                    f"வரி {line}-இல் '{target}' box-இன் மதிப்பை {old_v}-இலிருந்து {new_v}-ஆக மாற்றுகிறோம்{bd_formula}! "
                    f"காரணம்: {expr}."
                ),
                "tip": f"தற்போதைய memory நிலை: {_fmt_vars(variables)}",
                "emotion": "celebrating" if target in ("max", "min", "sum", "foundIndex") else "explaining",
            }
        if event == "ARRAY_UPDATED":
            idx = extra.get("updatedIndex", ptr_idx)
            old_v = extra.get("oldValue")
            new_v = extra.get("newValue")
            return {
                "explanation": f"வரி {line}-இல் {target}[{idx}] பெட்டியின் மதிப்பு {old_v}-இலிருந்து {new_v}-ஆக மாற்றப்பட்டது.",
                "tip": f"புதிய array: {variables.get(target)}",
                "emotion": "celebrating",
            }
        if event == "LOOP_ITERATION_START":
            if cond_res is True or cond_res is None:
                bounds = f" {loop_info['boundsSummary']}" if loop_info.get("boundsSummary") else ""
                ptr_txt = f" Pointers: {ptr_summary}." if ptr_summary else (f" இப்போது index {ptr_idx}-இல் இருக்கிறோம்." if ptr_idx is not None else "")
                return {
                    "explanation": (
                        f"Loop நிபந்தனை சரிபார்க்கிறோம்: {expr} ({result}). இது TRUE என்பதால் loop உள்ளே செல்கிறோம்!{ptr_txt}{bounds}"
                    ),
                    "tip": "நிபந்தனை TRUE இருக்கும் வரை loop திரும்பத் திரும்ப இயங்கும்; FALSE ஆனவுடன் நின்றுவிடும்.",
                    "emotion": "explaining",
                }
        if event == "LOOP_COMPLETED":
            bounds = f" {loop_info['whatHappensNow']}" if loop_info.get("whatHappensNow") else ""
            return {
                "explanation": f"Loop நிபந்தனை ({expr}) FALSE ஆகிவிட்டது! எனவே loop முடிந்து அடுத்த வரிக்கு செல்கிறோம்.{bounds}",
                "tip": "எல்லா உறுப்புகளையும் பார்த்து முடித்துவிட்டோம்!",
                "emotion": "happy",
            }
        if event == "CONDITION_EVALUATED":
            true_act = dec_info.get("trueAction")
            false_act = dec_info.get("falseAction")
            if cond_res:
                act_note = f" இதனால் `{true_act}` இயங்கும்." if true_act else ""
                return {
                    "explanation": f"வரி {line}-இல் ஒப்பீடு செய்கிறோம்: {expr} → {result}. இது TRUE!{act_note}",
                    "tip": f"Pointers: {ptr_summary}" if ptr_summary else "TRUE என்றால் பச்சை பாதையைப் பின்பற்றுகிறோம்.",
                    "emotion": "happy",
                }
            act_note = f" இதனால் {false_act}." if false_act else ""
            return {
                "explanation": f"வரி {line}-இல் ஒப்பீடு செய்கிறோம்: {expr} → {result}. இது FALSE என்பதால் if உள்ளே உள்ள code-ஐ தவிர்த்துவிடுவோம்.{act_note}",
                "tip": "FALSE என்றால் இந்த மாற்றம் தேவையில்லை — பாதுகாப்பாக அடுத்த படிக்குச் செல்லலாம்!",
                "emotion": "thinking",
            }
        if event == "STACK_INITIALIZED":
            return {
                "explanation": f"வரி {line}-இல் '{target}' என்ற Stack (LIFO - கடைசியில் வைத்தது முதலில் வெளியே) உருவாக்கப்படுகிறது.",
                "tip": "தட்டுகளை ஒன்றன் மேல் ஒன்றாக வைப்பது போல நினைத்துக் கொள்ளுங்கள்!",
                "emotion": "happy",
            }
        if event == "STACK_PUSH":
            return {
                "explanation": f"Stack-இன் மேலே {extra.get('value')} மதிப்பை push செய்கிறோம்.",
                "tip": f"தற்போதைய Stack: {variables.get(target)}",
                "emotion": "happy",
            }
        if event == "STACK_POP":
            return {
                "explanation": f"Stack-இன் மேலிருந்து {extra.get('value')} மதிப்பை pop செய்கிறோம் (LIFO).",
                "tip": f"மீதமுள்ள Stack: {variables.get(target)}",
                "emotion": "surprised",
            }
        if event == "QUEUE_INITIALIZED":
            return {
                "explanation": f"வரி {line}-இல் '{target}' என்ற Queue (FIFO - முதலில் வந்தது முதலில் செல்லும்) உருவாக்கப்படுகிறது.",
                "tip": "டிக்கெட் கவுண்டர் வரிசை போல நினைத்துக் கொள்ளுங்கள்!",
                "emotion": "happy",
            }
        if event == "QUEUE_ENQUEUE":
            return {
                "explanation": f"வரிசையின் பின்னால் {extra.get('value')} சேர்க்கப்படுகிறது.",
                "tip": f"தற்போதைய Queue: {variables.get(target)}",
                "emotion": "happy",
            }
        if event == "QUEUE_DEQUEUE":
            return {
                "explanation": f"வரிசையின் முன்பக்கத்திலிருந்து {extra.get('value')} வெளியே செல்கிறது (FIFO).",
                "tip": f"மீதமுள்ள Queue: {variables.get(target)}",
                "emotion": "surprised",
            }
        if event == "OUTPUT_PRINTED":
            return {
                "explanation": f"வரி {line}-இல் '{extra.get('printed', result)}' என்ற வெளியீடு திரையில் அச்சிடப்படுகிறது!",
                "tip": "System.out.println() முடிவை student பார்க்க திரையில் காட்டும்.",
                "emotion": "celebrating",
            }
        if event == "EXCEPTION_RAISED":
            return {
                "explanation": f"அச்சச்சோ! வரி {line}-இல் runtime error ஏற்பட்டது: {expr}.",
                "tip": "இந்தப் படிக்கு முந்தைய index மற்றும் variable மதிப்புகளைச் சரிபாருங்கள்.",
                "emotion": "surprised",
            }
        if event == "STORY_SUMMON_TOOLBOX":
            return {
                "explanation": f"வரி {line}: Java-வின் சிறப்பு உதவிப் பெட்டியை (toolbox) நமது கதைக்குள் அழைக்கிறோம்: `{expr}`.",
                "tip": "இதனால் Ready-made கருவிகளை மீண்டும் எழுதாமல் எளிதாகப் பயன்படுத்தலாம்!",
                "emotion": "happy",
            }
        if event == "STORY_CLASS_BLUEPRINT":
            return {
                "explanation": f"வரி {line}: '{target}' என்ற தங்க வரைபடத்தை (class blueprint) உருவாக்குகிறோம். இந்த கதையின் எல்லாப் பெட்டிகளும் இங்கேதான் வாழும்!",
                "tip": "Blueprint mode: உண்மையான memory values பார்க்க JDK/Docker உடன் இயக்கலாம்.",
                "emotion": "happy",
            }
        if event == "STORY_METHOD_PORTAL":
            return {
                "explanation": f"வரி {line}: `{expr}` என்ற செயல் அறைக்குள் (method) நுழைகிறோம் — ஒரு குறிப்பிட்ட பணியைச் செய்யும் தனி மந்திர அறை!",
                "tip": f"எதிர்பார்க்கப்படும் விடை: {result}.",
                "emotion": "explaining",
            }
        if event == "STORY_RETURN_TREASURE":
            return {
                "explanation": f"வரி {line}: இந்த அறை தனது வேலையை முடித்து தங்கப் பொக்கிஷத்தைத் (answer) திருப்பி அனுப்புகிறது: `{expr}`!",
                "tip": "return வரி கிடைத்ததும் control மீண்டும் அழைத்த இடத்திற்குச் செல்லும்.",
                "emotion": "celebrating",
            }
        if event == "STORY_ACTION_STEP":
            return {
                "explanation": f"வரி {line}: நமது கதையின் அடுத்த கட்டம் — `{expr}`.",
                "tip": "இது Story Blueprint விளக்கம்; ஒவ்வொரு வரியும் திட்டப்படி என்ன செய்கிறது என்பதை காட்டுகிறது.",
                "emotion": "explaining",
            }
        return {
            "explanation": f"வரி {line}: {expr} ({result}). தற்போதைய மதிப்புகள்: {_fmt_vars(variables)}.",
            "tip": "ஒவ்வொரு வரியையும் பொறுமையாகப் படித்து பாருங்கள்!",
            "emotion": "explaining",
        }

    # --- English (Beginner-friendly, warm, exact trace values) ---
    if event == "ARRAY_INITIALIZED":
        val = variables.get(target, [])
        return {
            "explanation": (
                f"On line {line}, we create an array (a row of numbered storage boxes) called '{target}' "
                f"with {len(val)} items (indices 0 to {max(0, len(val)-1)}): {val}."
            ),
            "tip": "In Java, array indexing always starts at 0 — not 1!",
            "emotion": "happy",
        }
    if event == "VARIABLE_INITIALIZED":
        val = variables.get(target, result)
        bd_formula = breakdown.get("formula")
        origin_note = breakdown.get("originNote")
        detail_msg = ""
        if bd_formula:
            detail_msg += f" Calculation: {bd_formula}."
        if origin_note:
            detail_msg += f" {origin_note}"
        return {
            "explanation": (
                f"On line {line}, we create '{target}' and store {val}.{detail_msg}"
            ),
            "tip": ptr_summary or "Think of a variable as a named box that holds its live computed value.",
            "emotion": "explaining",
        }
    if event == "VARIABLE_UPDATED":
        old_v = extra.get("oldValue")
        new_v = extra.get("newValue", variables.get(target))
        if "++" in expr or "--" in expr:
            direction = "forward (+1)" if "++" in expr else "backward (-1)"
            dest = f" {breakdown['originNote']}" if breakdown.get("originNote") else ""
            return {
                "explanation": f"We move pointer '{target}' {direction} ({old_v} → {new_v}).{dest}",
                "tip": f"Live pointers: {ptr_summary}" if ptr_summary else f"Updated pointer: {target} = {variables.get(target)}.",
                "emotion": "explaining",
            }
        bd_formula = f" ({breakdown['formula']})" if breakdown.get("formula") else ""
        return {
            "explanation": (
                f"We update '{target}' from {old_v} to {new_v} via '{expr}'{bd_formula}."
            ),
            "tip": f"Memory right now: {_fmt_vars(variables)}",
            "emotion": "celebrating" if target in ("max", "min", "sum", "foundIndex") else "explaining",
        }
    if event == "ARRAY_UPDATED":
        idx = extra.get("updatedIndex", ptr_idx)
        old_v = extra.get("oldValue")
        new_v = extra.get("newValue")
        return {
            "explanation": f"We update box {target}[{idx}] from {old_v} to {new_v}.",
            "tip": f"Array now looks like: {variables.get(target)}",
            "emotion": "celebrating",
        }
    if event == "LOOP_ITERATION_START":
        bounds = f" {loop_info['boundsSummary']}" if loop_info.get("boundsSummary") else ""
        ptr_txt = f" Active pointers: {ptr_summary}." if ptr_summary else (f" Currently at index {ptr_idx}." if ptr_idx is not None else "")
        return {
            "explanation": (
                f"Checking loop guard '{expr}': {result}. Because it is TRUE, we enter the loop body.{ptr_txt}{bounds}"
            ),
            "tip": "A loop keeps repeating while its guard is TRUE and stops the instant it turns FALSE.",
            "emotion": "explaining",
        }
    if event == "LOOP_COMPLETED":
        what_now = f" {loop_info['whatHappensNow']}" if loop_info.get("whatHappensNow") else ""
        return {
            "explanation": f"Loop guard '{expr}' evaluated to FALSE ({result}), so we exit the loop cleanly!{what_now}",
            "tip": "All iterations in range are finished — moving to the next statement after the loop.",
            "emotion": "happy",
        }
    if event == "CONDITION_EVALUATED":
        sub = dec_info.get("substituted")
        true_act = dec_info.get("trueAction")
        false_act = dec_info.get("falseAction")
        sub_txt = f" ({sub})" if sub and sub != expr else ""
        if cond_res:
            act_txt = f" Running: `{true_act}`." if true_act else ""
            return {
                "explanation": f"Decision on line {line}: '{expr}'{sub_txt} → {result}. Since TRUE, we enter the if block!{act_txt}",
                "tip": f"Pointers: {ptr_summary}" if ptr_summary else "Green path! The condition passed.",
                "emotion": "happy",
            }
        act_txt = f" Otherwise: {false_act}." if false_act else ""
        return {
            "explanation": f"Decision on line {line}: '{expr}'{sub_txt} → {result}. Since FALSE, we skip the if block.{act_txt}",
            "tip": "Not every check triggers an update — skipping keeps the current state safe!",
            "emotion": "thinking",
        }
    if event == "STACK_INITIALIZED":
        return {
            "explanation": f"We create an empty Stack named '{target}' — it follows LIFO (Last In, First Out).",
            "tip": "Picture a stack of plates: you add and take from the top!",
            "emotion": "happy",
        }
    if event == "STACK_PUSH":
        return {
            "explanation": f"We push {extra.get('value')} onto the top of '{target}'.",
            "tip": f"Stack (bottom → top): {variables.get(target)}",
            "emotion": "happy",
        }
    if event == "STACK_POP":
        return {
            "explanation": f"We pop {extra.get('value')} off the top of '{target}' (LIFO).",
            "tip": f"Remaining stack: {variables.get(target)}",
            "emotion": "surprised",
        }
    if event == "QUEUE_INITIALIZED":
        return {
            "explanation": f"We create an empty Queue named '{target}' — it follows FIFO (First In, First Out).",
            "tip": "Picture a ticket line: the first person in is served first!",
            "emotion": "happy",
        }
    if event == "QUEUE_ENQUEUE":
        return {
            "explanation": f"{extra.get('value')} joins the back of queue '{target}'.",
            "tip": f"Queue (front → back): {variables.get(target)}",
            "emotion": "happy",
        }
    if event == "QUEUE_DEQUEUE":
        return {
            "explanation": f"{extra.get('value')} leaves the front of queue '{target}' (FIFO).",
            "tip": f"Remaining queue: {variables.get(target)}",
            "emotion": "surprised",
        }
    if event == "OUTPUT_PRINTED":
        return {
            "explanation": f"Line {line} prints '{extra.get('printed', result)}' to the console output!",
            "tip": "Output lets us see the final answer produced by the program.",
            "emotion": "celebrating",
        }
    if event == "EXCEPTION_RAISED":
        return {
            "explanation": f"Oops! Line {line} hit a runtime error: {expr}.",
            "tip": "Inspect the variable values right before this step to see why it happened.",
            "emotion": "surprised",
        }
    if event == "STORY_SUMMON_TOOLBOX":
        return {
            "explanation": f"Line {line} unlocks a helper toolbox from Java's library: `{expr}` — ready-made magic we don't have to build from scratch!",
            "tip": "Think of imports as bringing a specialized kit onto your workbench.",
            "emotion": "happy",
        }
    if event == "STORY_CLASS_BLUEPRINT":
        return {
            "explanation": f"Line {line} opens the golden blueprint for `{target}`! Every box and action in this story lives inside this castle.",
            "tip": "Story Blueprint mode: connect JDK/Docker for live runtime memory values.",
            "emotion": "happy",
        }
    if event == "STORY_METHOD_PORTAL":
        return {
            "explanation": f"Line {line} defines the action portal `{expr}` — a dedicated room built to perform one clear mission.",
            "tip": f"Promised treasure type: {result}.",
            "emotion": "explaining",
        }
    if event == "STORY_RETURN_TREASURE":
        return {
            "explanation": f"Line {line} hands the finished golden treasure back to whoever called this room: `{expr}`!",
            "tip": "Once a return runs, the method closes its door and sends the value out.",
            "emotion": "celebrating",
        }
    if event == "STORY_ACTION_STEP":
        return {
            "explanation": f"Line {line} carries the story forward with `{expr}`.",
            "tip": "This structural walkthrough helps you visualize every line of any Java program.",
            "emotion": "explaining",
        }
    return {
        "explanation": f"Line {line}: {expr} ({result}). Current values: {_fmt_vars(variables)}.",
        "tip": "Take your time and replay any step if something feels fast!",
        "emotion": "explaining",
    }


def answer_doubt_offline(
    student_question: str,
    selected_line: str,
    line_number: int,
    step_number: int,
    variables: Dict[str, Any],
    event_type: str,
    evaluated_result: Optional[str],
    language: str = "en",
    original_question: str = "",
) -> Dict[str, Any]:
    q_low = student_question.lower()
    vars_summary = _fmt_vars(variables)
    is_ta = language == "ta"

    # Special rich contextual answer for assigning arr[i] to max
    if "max" in selected_line and ("arr[" in selected_line or "max" in q_low):
        arr = variables.get("arr")
        idx = variables.get("i")
        cur_max = variables.get("max")
        elem = arr[idx] if isinstance(arr, list) and isinstance(idx, int) and 0 <= idx < len(arr) else None
        if is_ta:
            return {
                "answer": f"வரி {line_number} (`{selected_line.strip()}`) மிக முக்கியமான இடம்! தற்போது வரை பார்த்த எண்களில் {elem if elem is not None else 'இந்த புதிய எண்'} பெரியதாக இருப்பதால், அதை `max` box-இல் சேமிக்கிறோம்.",
                "whyNeeded": "புதிய பெரிய எண்ணை `max`-இல் சேமிக்காவிட்டால், loop முடிந்ததும் நமது மிகப்பெரிய விடை தொலைந்துவிடும்.",
                "currentValues": vars_summary,
                "simpleExample": "ஒரு போட்டியில் 'தற்போதைய அதிகபட்ச மதிப்பெண்' எழுதி வைத்திருக்கும் பலகை போல — அதைவிட அதிகம் எடுத்தவர் வந்தால் புதிய மதிப்பெண்ணை மாற்றி எழுதுகிறோம்!",
                "replayRecommended": True,
                "suggestedEmotion": "encouraging",
                "followUpPrompt": "இந்தப் படியை மீண்டும் replay செய்து `max` box மாறுவதைப் பார்க்கலாமா?",
            }
        return {
            "answer": (
                f"On line {line_number} (`{selected_line.strip()}`), we just found a number bigger than our current champion! "
                + (f"Since `arr[{idx}]` ({elem}) beat our previous `max`, we store it inside `max`." if elem is not None else "So we update `max` to remember it.")
            ),
            "whyNeeded": (
                "If we didn't update `max`, the program would forget the biggest number it saw and return an older, smaller value when the loop ends."
            ),
            "currentValues": f"Right now at Step {step_number}: {vars_summary}" + (f" (max = {cur_max})" if cur_max is not None else ""),
            "simpleExample": (
                "Imagine keeping a high-score board: if the score says 3 and a player scores 8, you erase 3 and write 8. Later when someone scores 2, you keep 8!"
            ),
            "replayRecommended": True,
            "suggestedEmotion": "encouraging",
            "followUpPrompt": "Also check: what happens if every number in `arr` were negative and we started with `int max = 0;`?",
        }

    # General contextual answer about loops
    if "for (" in selected_line or "while (" in selected_line or "loop" in q_low:
        if is_ta:
            return {
                "answer": f"வரி {line_number} (`{selected_line.strip()}`) ஒரு loop. ஒரே வேலையை array-இல் உள்ள ஒவ்வொரு element-க்கும் திரும்பத் திரும்ப செய்ய இது உதவுகிறது.",
                "whyNeeded": "இல்லையென்றால் ஒவ்வொரு index-க்கும் தனித்தனியாக code எழுத வேண்டியிருக்கும்!",
                "currentValues": vars_summary,
                "simpleExample": "வகுப்பில் உள்ள எல்லா மாணவர்களின் வருகைப் பதிவை ஒவ்வொன்றாகப் படிப்பது போல.",
                "replayRecommended": True,
                "suggestedEmotion": "explaining",
                "followUpPrompt": "Loop index (`i`) ஒவ்வொரு முறையும் எவ்வாறு நகர்கிறது என்று replay செய்து பார்க்கலாமா?",
            }
        return {
            "answer": f"Line {line_number} (`{selected_line.strip()}`) controls a loop so the program can repeat the same check for every item automatically.",
            "whyNeeded": "Without a loop, you'd have to copy-paste the same `if` check for every single index — and it wouldn't work for arrays of unknown length!",
            "currentValues": f"At Step {step_number}: {vars_summary} | Evaluation: {evaluated_result or event_type}",
            "simpleExample": "Think of checking attendance down a row of desks: start at desk 0, check, move to desk 1, stop when you run out of desks.",
            "replayRecommended": True,
            "suggestedEmotion": "explaining",
            "followUpPrompt": "Want to step backward and watch the pointer move one index at a time?",
        }

    # Negative edge-case question
    if "negative" in q_low or "0" in q_low and "max" in q_low:
        if is_ta:
            return {
                "answer": "சிறப்பான கேள்வி! `int max = 0;` என்று வைத்தால், `arr = {-10, -3, -7}` போன்ற negative array-இல் எந்த எண்ணும் 0-ஐ விடப் பெரியது இல்லை — எனவே தவறாக `0` என்றே விடை வரும்!",
                "whyNeeded": "`max`-ஐ `arr[0]` (array காலி இல்லை என்பதை உறுதிப்படுத்திய பின்) அல்லது `Integer.MIN_VALUE` என்று தொடங்குவதே பாதுகாப்பானது.",
                "currentValues": vars_summary,
                "simpleExample": "`{-10, -3, -7}`-இல் உண்மையான மிகப்பெரிய எண் `-3`, `0` அல்ல!",
                "replayRecommended": True,
                "suggestedEmotion": "celebrating",
                "followUpPrompt": "நீங்கள் `int max = arr[0];` என்று மாற்றி மீண்டும் test cases இயக்கிப் பார்க்கலாம்!",
            }
        return {
            "answer": "Great catch! If you initialize `int max = 0;` and pass `{-10, -3, -7}`, no element is greater than 0 — so the program wrongly returns `0` even though `0` isn't even in the array!",
            "whyNeeded": "Initializing `int max = arr[0];` (after checking `arr.length > 0`) or `Integer.MIN_VALUE` guarantees negative arrays work correctly.",
            "currentValues": f"At Step {step_number}: {vars_summary}",
            "simpleExample": "Between `-10`, `-3`, and `-7`, `-3` is the warmest temperature — definitely not `0`!",
            "replayRecommended": True,
            "suggestedEmotion": "celebrating",
            "followUpPrompt": "Try changing `int max = 0;` to `int max = arr[0];` in the editor and re-run the tests!",
        }

    # Fallback grounded answer for any other line/question
    if is_ta:
        return {
            "answer": f"வரி {line_number}-இல் (`{selected_line.strip()}`) இப்போது `{event_type}` நடைபெறுகிறது. {('முடிவு: ' + str(evaluated_result)) if evaluated_result else ''}",
            "whyNeeded": f"இந்த படி உங்கள் கேள்விக்கான ('{original_question or 'நிரல் ஓட்டம்'}') தீர்வை படிப்படியாக உருவாக்க உதவுகிறது.",
            "currentValues": vars_summary,
            "simpleExample": f"இப்போது இந்த line இயங்கியதும் memory-இல் உள்ள values: {vars_summary}.",
            "replayRecommended": True,
            "suggestedEmotion": "encouraging",
            "followUpPrompt": "வேண்டுமானால் இந்த step-ஐ மீண்டும் replay செய்து பார்க்கலாம், அல்லது வேறு குறிப்பிட்ட வரியைப் பற்றி கேளுங்கள்!",
        }
    return {
        "answer": (
            f"Right now at Step {step_number} (Line {line_number}: `{selected_line.strip()}`), "
            f"the program is performing `{event_type}`"
            + (f", which evaluated to **{evaluated_result}**." if evaluated_result else ".")
        ),
        "whyNeeded": (
            f"This operation updates or checks program state needed to solve: "
            f"\"{original_question or 'your Java program'}\"."
        ),
        "currentValues": f"Current verified memory snapshot: {vars_summary}",
        "simpleExample": "Try comparing the boxes before this step (click Previous) and right after this step (click Next) to spot what changed!",
        "replayRecommended": True,
        "suggestedEmotion": "encouraging",
        "followUpPrompt": "Notice: this explanation is grounded directly in the execution trace. Set an LLM API key in `.env` for deeper open-ended Q&A!",
    }
