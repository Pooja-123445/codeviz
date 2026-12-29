import pytest
from fastapi.testclient import TestClient

from app.java_subset_tracer import JavaSubsetTracer, run_test_cases
from app.main import app

client = TestClient(app)


SAMPLE_MAX_ARRAY = """public class Main {
    public static void main(String[] args) {
        int[] arr = {3, 8, 2, 5};
        int max = 0;

        for (int i = 0; i < arr.length; i++) {
            if (arr[i] > max) {
                max = arr[i];
            }
        }
        System.out.println(max);
    }
}"""


def test_find_max_array_trace_and_edge_warning():
    res = JavaSubsetTracer(SAMPLE_MAX_ARRAY).run()
    assert res["compilationSuccess"] is True
    assert res["runtimeSuccess"] is True
    assert res["stdout"].strip() == "8"
    assert len(res["steps"]) >= 12
    # Should emit the max = 0 negative edge-case warning
    assert any(i["category"] == "POTENTIAL_LOGICAL_ISSUE" and "negative" in i["message"].lower() for i in res["issues"])
    # Verify actual variable progression for max: 0 -> 3 -> 8
    max_values = [s["variables"].get("max") for s in res["steps"] if "max" in s["variables"]]
    assert 0 in max_values
    assert 3 in max_values
    assert 8 in max_values


def test_snippet_mode_without_class_wrapper():
    snippet = """int[] arr = {3, 8, 2, 5};
int max = 0;
for (int i = 0; i < arr.length; i++) {
    if (arr[i] > max) {
        max = arr[i];
    }
}"""
    res = JavaSubsetTracer(snippet).run()
    assert res["compilationSuccess"] is True
    assert res["runtimeSuccess"] is True
    assert res["steps"][-1]["variables"]["max"] == 8


def test_syntax_error_missing_semicolon():
    bad = """int x = 5
System.out.println(x);"""
    res = JavaSubsetTracer(bad).run()
    assert res["compilationSuccess"] is False
    assert any(i["category"] == "CONFIRMED_COMPILER_ERROR" for i in res["issues"])


def test_runtime_array_index_out_of_bounds():
    bad = """int[] arr = {1, 2, 3};
for (int i = 0; i <= arr.length; i++) {
    System.out.println(arr[i]);
}"""
    res = JavaSubsetTracer(bad).run()
    assert res["compilationSuccess"] is True
    assert res["runtimeSuccess"] is False
    assert "ArrayIndexOutOfBoundsException" in res["stderr"]


def test_stack_push_pop_trace():
    code = """Stack<Integer> stack = new Stack<>();
stack.push(10);
stack.push(20);
int popped = stack.pop();
System.out.println(popped);"""
    res = JavaSubsetTracer(code).run()
    assert res["compilationSuccess"] is True
    assert res["runtimeSuccess"] is True
    assert res["stdout"].strip() == "20"
    assert any(s["event"] == "STACK_PUSH" for s in res["steps"])
    assert any(s["event"] == "STACK_POP" for s in res["steps"])


def test_queue_enqueue_dequeue_trace():
    code = """Queue<Integer> q = new LinkedList<>();
q.add(10);
q.add(20);
int front = q.remove();
System.out.println(front);"""
    res = JavaSubsetTracer(code).run()
    assert res["compilationSuccess"] is True
    assert res["runtimeSuccess"] is True
    assert res["stdout"].strip() == "10"
    assert any(s["event"] == "QUEUE_ENQUEUE" for s in res["steps"])
    assert any(s["event"] == "QUEUE_DEQUEUE" for s in res["steps"])


def test_api_execute_auto_test_cases():
    resp = client.post("/execute", json={
        "sourceCode": SAMPLE_MAX_ARRAY,
        "questionText": "Find the maximum number in an array",
    })
    assert resp.status_code == 200
    data = resp.json()
    assert data["compilationSuccess"] is True
    assert data["stdout"].strip() == "8"
    # Normal passes, all-negative fails because max = 0!
    tc_map = {t["label"]: t["passed"] for t in data["testResults"]}
    assert tc_map["Normal positive array"] is True
    assert tc_map["All negative numbers (edge case)"] is False
    assert data["complexity"]["time"] == "O(n)"


def test_api_health():
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


def test_advanced_binary_tree_uses_story_blueprint_mode():
    tree_code = """public class Main {
    static class TreeNode {
        int val;
        TreeNode left, right;
        TreeNode(int v) { this.val = v; }
    }
    static void inorder(TreeNode node) {
        if (node == null) return;
        inorder(node.left);
        System.out.println(node.val);
        inorder(node.right);
    }
    public static void main(String[] args) {
        TreeNode root = new TreeNode(20);
        inorder(root);
    }
}"""
    resp = client.post("/execute", json={"sourceCode": tree_code, "questionText": "Inorder traversal of binary tree"})
    assert resp.status_code == 200
    data = resp.json()
    assert data["compilationSuccess"] is True
    assert data["traceSource"] == "STORY_BLUEPRINT_MODE"
    assert data["totalSteps"] >= 5
    assert data["storyNote"] is not None


def test_program_intent_detection_and_security_headers():
    resp = client.post("/execute", json={
        "sourceCode": SAMPLE_MAX_ARRAY,
        "questionText": "",
    })
    assert resp.status_code == 200
    assert resp.headers.get("X-Content-Type-Options") == "nosniff"
    assert resp.headers.get("X-Frame-Options") == "DENY"
    data = resp.json()
    dp = data.get("detectedProgram")
    assert dp is not None
    assert dp["detectedTopic"] == "Arrays"
    assert "max" in dp["detectedTitle"].lower()
    assert "arr[0]" in dp["gentleTip"]


def test_program_intent_hashmap_detection():
    hm_code = """import java.util.HashMap;
public class Main {
    public static void main(String[] args) {
        HashMap<Integer, Integer> map = new HashMap<>();
        map.put(1, 2);
        System.out.println(map.get(1));
    }
}"""
    resp = client.post("/execute", json={"sourceCode": hm_code})
    assert resp.status_code == 200
    dp = resp.json()["detectedProgram"]
    assert dp["detectedTopic"] == "HashMap"
    assert "O(1)" in dp["approachNote"]


def test_story_blueprint_visualizes_stack_push_pop_and_hashmap():
    from app.story_blueprint import build_story_blueprint

    code = """import java.util.Stack;
import java.util.HashMap;
public class Main {
    public static void main(String[] args) {
        Stack<Integer> stack = new Stack<>();
        stack.push(10);
        stack.push(20);
        int top = stack.pop();
        HashMap<Integer, Integer> map = new HashMap<>();
        map.put(1, 100);
        System.out.println(top);
    }
}"""
    bp = build_story_blueprint(code)
    assert bp is not None
    events = [s["event"] for s in bp["steps"]]
    assert "STACK_INITIALIZED" in events
    assert events.count("STACK_PUSH") == 2
    assert "STACK_POP" in events
    push_20 = [s for s in bp["steps"] if s["event"] == "STACK_PUSH" and s["extra"].get("value") == "20"][0]
    assert push_20["variables"]["stack"] == ["10", "20"]
    assert push_20["variableTypes"]["stack"] == "stack"
    pop_step = [s for s in bp["steps"] if s["event"] == "STACK_POP"][0]
    assert pop_step["variables"]["stack"] == ["10"]
    map_put = [s for s in bp["steps"] if s["event"] == "VARIABLE_UPDATED" and s["variableTypes"].get("map") == "hashmap" and "1 → 100" in s["variables"].get("map", [])]
    assert len(map_put) == 1



