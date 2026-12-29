from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_ai_health():
    r = client.get("/health")
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "ok"
    assert data["activeMode"] == "TRACE_RULE_ENGINE"


def test_explain_bilingual_english_and_tamil():
    r = client.post("/explain", json={
        "questionText": "Find max in array",
        "language": "ta",
        "steps": [
            {
                "step": 1,
                "line": 3,
                "event": "ARRAY_INITIALIZED",
                "expression": "int[] arr = [3, 8, 2, 5]",
                "targetName": "arr",
                "variables": {"arr": [3, 8, 2, 5]},
            },
            {
                "step": 2,
                "line": 7,
                "event": "CONDITION_EVALUATED",
                "expression": "arr[i] > max",
                "evaluatedResult": "8 > 3 → TRUE",
                "conditionResult": True,
                "variables": {"arr": [3, 8, 2, 5], "max": 3, "i": 1},
            },
        ],
    })
    assert r.status_code == 200
    data = r.json()
    assert len(data["explanations"]) == 2
    assert "array" in data["explanations"][0]["en"]["explanation"].lower()
    assert data["explanations"][0]["en"]["theory"]
    assert data["explanations"][0]["en"]["practical"]
    assert data["explanations"][0]["en"]["purpose"]
    assert data["explanations"][0]["ta"]["theory"]
    # Tamil response must preserve Tamil script
    assert "வரி" in data["explanations"][0]["ta"]["explanation"]
    assert data["explanations"][1]["active"]["emotion"] == "happy"


def test_contextual_doubt_max_assignment():
    r = client.post("/doubt", json={
        "studentQuestion": "Why are we assigning arr[i] to max?",
        "originalQuestion": "Find the maximum number in an array",
        "selectedLine": "max = arr[i];",
        "lineNumber": 8,
        "stepNumber": 9,
        "eventType": "VARIABLE_UPDATED",
        "evaluatedResult": "3 → 8",
        "variables": {"arr": [3, 8, 2, 5], "max": 8, "i": 1},
        "language": "en",
    })
    assert r.status_code == 200
    data = r.json()
    assert "max" in data["answer"].lower()
    assert data["replayRecommended"] is True
    assert data["aiSource"] == "TRACE_RULE_ENGINE"


def test_contextual_doubt_tamil():
    r = client.post("/doubt", json={
        "studentQuestion": "இங்கே max = arr[i] ஏன் எழுதுறோம்?",
        "originalQuestion": "Find the maximum number in an array",
        "selectedLine": "max = arr[i];",
        "lineNumber": 8,
        "stepNumber": 9,
        "eventType": "VARIABLE_UPDATED",
        "variables": {"arr": [3, 8, 2, 5], "max": 8, "i": 1},
        "language": "ta",
    })
    assert r.status_code == 200
    data = r.json()
    assert "max" in data["answer"]
    assert "வரி" in data["answer"]
