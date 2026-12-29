"""
Automatic Java Program Analyzer & Gentle Optimal-Approach Advisor.

Inspects any submitted Java source code and detects:
- What problem the program appears to solve (English & Tamil title).
- The DSA topic (Arrays, Strings, HashMap, Sliding Window, Two Pointers, Stack, Queue, Linked List, Trees, Graphs, Sorting, Searching, Recursion, General).
- A gentle beginner-friendly tip acknowledging brute-force approaches and suggesting an optimal idea when appropriate.
"""

from __future__ import annotations

import re
from typing import Any, Dict


def analyze_program_intent(source: str, user_question: str = "") -> Dict[str, Any]:
    low = source.lower()

    if "hashmap" in low or "hashset" in low or "map.put" in low:
        return {
            "detectedTitle": "HashMap / Frequency Lookup Program",
            "detectedTitleTa": "HashMap / எண் கணக்கீடு நிரல்",
            "detectedTopic": "HashMap",
            "approachNote": "Using HashMap gives fast O(1) average lookup instead of nested loops!",
            "gentleTip": "Nice choice! HashMap avoids brute-force nested loops and keeps your code super fast.",
        }
    if re.search(r"left\s*<=\s*right|left\s*<\s*right", low) and "right--" in low and "left++" in low:
        return {
            "detectedTitle": "Two Pointers Pattern Program",
            "detectedTitleTa": "Two Pointers முறை நிரல்",
            "detectedTopic": "Two Pointers",
            "approachNote": "Two pointers scan from both ends in O(n) time and O(1) extra space.",
            "gentleTip": "Great! Two pointers is much cleaner than comparing every pair with nested loops.",
        }
    if re.search(r"windowsum|windowstart|start\+\+|maxsum", low) and "for" in low:
        return {
            "detectedTitle": "Sliding Window Subarray Program",
            "detectedTitleTa": "Sliding Window துணை-array நிரல்",
            "detectedTopic": "Sliding Window",
            "approachNote": "Sliding window reuses previous window sums in O(n) instead of recomputing in O(n*k).",
            "gentleTip": "Awesome pattern! Reusing the window sum is far faster than brute-force re-summing.",
        }
    if "stack<" in low or ".push(" in low or ".pop(" in low:
        return {
            "detectedTitle": "Stack (LIFO) Operations Program",
            "detectedTitleTa": "Stack (LIFO) செயல்பாட்டு நிரல்",
            "detectedTopic": "Stack",
            "approachNote": "Stack follows Last-In, First-Out (LIFO) order.",
            "gentleTip": "Think of a stack of plates: always push and pop from the top!",
        }
    if "queue<" in low or ".offer(" in low or ".poll(" in low or (".add(" in low and ".remove(" in low):
        return {
            "detectedTitle": "Queue (FIFO) Operations Program",
            "detectedTitleTa": "Queue (FIFO) செயல்பாட்டு நிரல்",
            "detectedTopic": "Queue",
            "approachNote": "Queue follows First-In, First-Out (FIFO) order.",
            "gentleTip": "Picture a ticket line: the first person to join is served first!",
        }
    if "treenode" in low or ("node.left" in low and "node.right" in low):
        return {
            "detectedTitle": "Binary Tree Traversal Program",
            "detectedTitleTa": "Binary Tree பயணம் நிரல்",
            "detectedTopic": "Trees",
            "approachNote": "Traverses parent and child nodes recursively (Left, Root, Right).",
            "gentleTip": "Trace the base case (node == null) first — it stops infinite recursion!",
        }
    if re.search(r"\bclass\s+node\b", low) or ".next" in low:
        return {
            "detectedTitle": "Linked List Traversal Program",
            "detectedTitleTa": "Linked List பயணம் நிரல்",
            "detectedTopic": "Linked List",
            "approachNote": "Follows node.next references step by step until null.",
            "gentleTip": "Always check curr != null before accessing curr.val to avoid NullPointerException!",
        }
    if "adj" in low or "graph" in low or "bfs" in low or "dfs" in low:
        return {
            "detectedTitle": "Graph Traversal Program",
            "detectedTitleTa": "Graph பயணம் நிரல்",
            "detectedTopic": "Graphs",
            "approachNote": "Explores connected vertices and edges while tracking visited nodes.",
            "gentleTip": "Remember to mark nodes as visited so cycles don't trap you in an infinite loop!",
        }
    if re.search(r"\bmax\b", low) and "arr[" in low:
        has_zero_init = bool(re.search(r"int\s+max\s*=\s*0\s*;", low))
        return {
            "detectedTitle": "Find the Maximum Number in an Array",
            "detectedTitleTa": "ஒரு array-இல் மிகப்பெரிய எண்ணை கண்டுபிடித்தல்",
            "detectedTopic": "Arrays",
            "approachNote": "Single pass linear scan: O(n) time, O(1) space.",
            "gentleTip": (
                "Gentle tip: Initializing max = 0 works for positive arrays, but try max = arr[0] so negative arrays also pass!"
                if has_zero_init
                else "Clean O(n) scan! Your initialization handles edge cases thoughtfully."
            ),
        }
    if re.search(r"\bmin\b", low) and "arr[" in low:
        return {
            "detectedTitle": "Find the Minimum Number in an Array",
            "detectedTitleTa": "ஒரு array-இல் மிகச்சிறிய எண்ணை கண்டுபிடித்தல்",
            "detectedTopic": "Arrays",
            "approachNote": "Single pass linear scan: O(n) time, O(1) space.",
            "gentleTip": "Gentle tip: Initialize min = arr[0] (after checking arr.length > 0) so all-positive arrays work too!",
        }
    if "for" in low and re.search(r"for\s*\([^)]*\)[\s\S]{0,120}for\s*\(", low):
        if "arr[j]" in low and "temp" in low:
            return {
                "detectedTitle": "Array Sorting (Swap-Based / Bubble Sort)",
                "detectedTitleTa": "Array வரிசைப்படுத்தல் (Bubble Sort)",
                "detectedTopic": "Sorting",
                "approachNote": "Nested loop brute-force sort: O(n²) time, O(1) space.",
                "gentleTip": "Brute force is totally okay to learn! Later, try Arrays.sort() or Merge Sort for O(n log n) speed.",
            }
        return {
            "detectedTitle": "Nested Loop Pattern / Pair Check",
            "detectedTitleTa": "Nested Loop ஜோடி சரிபார்ப்பு நிரல்",
            "detectedTopic": "Arrays",
            "approachNote": "Nested loops take O(n²) time.",
            "gentleTip": "Brute force nested loops work great for small inputs! For larger inputs, consider a HashMap or Two Pointers for O(n) time.",
        }
    if "charat" in low or "reversed" in low or "string" in low:
        return {
            "detectedTitle": "String Manipulation Program",
            "detectedTitleTa": "String மாற்ற நிரல்",
            "detectedTopic": "Strings",
            "approachNote": "Processes characters sequentially.",
            "gentleTip": "Gentle tip: In Java, Strings are immutable — StringBuilder is faster when appending inside a loop!",
        }
    if "target" in low and "==" in low:
        return {
            "detectedTitle": "Linear Search in an Array",
            "detectedTitleTa": "Array-இல் Linear Search தேடல்",
            "detectedTopic": "Searching",
            "approachNote": "Checks elements one by one: O(n) time.",
            "gentleTip": "Linear search works on any array! If the array is sorted, Binary Search cuts it to O(log n).",
        }

    return {
        "detectedTitle": user_question.strip() or "Custom Java Program Walkthrough",
        "detectedTitleTa": user_question.strip() or "தனிப்பயன் Java நிரல் விளக்கம்",
        "detectedTopic": "Java Basics",
        "approachNote": "Executes line by line following Java control flow.",
        "gentleTip": "Great practice! Once it passes, check if any loop or extra memory can be simplified.",
    }
