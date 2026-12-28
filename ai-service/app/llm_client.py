"""
Configurable LLM API client supporting Google Gemini and OpenAI.
Reads provider and API keys strictly from environment variables — never hardcoded.
"""

from __future__ import annotations

import json
import os
from typing import Any, Dict, Optional

import httpx


def get_llm_status() -> Dict[str, Any]:
    provider = os.getenv("LLM_PROVIDER", "none").strip().lower()
    if provider == "gemini" and os.getenv("GEMINI_API_KEY"):
        return {"provider": "gemini", "configured": True, "model": os.getenv("GEMINI_MODEL", "gemini-2.0-flash")}
    if provider == "openai" and os.getenv("OPENAI_API_KEY"):
        return {"provider": "openai", "configured": True, "model": os.getenv("OPENAI_MODEL", "gpt-4o-mini")}
    return {"provider": "none", "configured": False, "model": None}


async def call_llm_json(system_prompt: str, user_prompt: str) -> Optional[Dict[str, Any]]:
    status = get_llm_status()
    if not status["configured"]:
        return None

    provider = status["provider"]
    model = status["model"]

    async with httpx.AsyncClient(timeout=20.0) as client:
        if provider == "gemini":
            api_key = os.getenv("GEMINI_API_KEY", "")
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
            payload = {
                "contents": [{"role": "user", "parts": [{"text": f"{system_prompt}\n\n{user_prompt}"}]}],
                "generationConfig": {"responseMimeType": "application/json", "temperature": 0.3},
            }
            resp = await client.post(url, json=payload)
            resp.raise_for_status()
            data = resp.json()
            text = data["candidates"][0]["content"]["parts"][0]["text"]
            return json.loads(text)

        if provider == "openai":
            api_key = os.getenv("OPENAI_API_KEY", "")
            url = "https://api.openai.com/v1/chat/completions"
            headers = {"Authorization": f"Bearer {api_key}"}
            payload = {
                "model": model,
                "response_format": {"type": "json_object"},
                "temperature": 0.3,
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
            }
            resp = await client.post(url, headers=headers, json=payload)
            resp.raise_for_status()
            data = resp.json()
            text = data["choices"][0]["message"]["content"]
            return json.loads(text)

    return None
