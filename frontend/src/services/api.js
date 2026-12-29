const BACKEND_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api';
const EXECUTION_URL = import.meta.env.VITE_EXECUTION_URL || 'https://codeviz-execution-service.onrender.com';
const AI_URL = import.meta.env.VITE_AI_URL || 'https://codeviz-ai-service.onrender.com';
async function safeFetchJson(url, options = {}, timeoutMs = 4500) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: ctrl.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    const text = await res.text();
    const data = text ? JSON.parse(text) : {};
    if (!res.ok) {
      throw new Error(data.error || data.detail || `Request failed (${res.status})`);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkServiceHealth() {
  const [backend, execution, ai] = await Promise.allSettled([
    safeFetchJson(`${BACKEND_URL}/health`, {}, 15000),
    safeFetchJson(`${EXECUTION_URL}/health`, {}, 15000),
    safeFetchJson(`${AI_URL}/health`, {}, 15000),
  ]);
  return {
    backend: backend.status === 'fulfilled' ? backend.value : null,
    execution: execution.status === 'fulfilled' ? execution.value : null,
    ai: ai.status === 'fulfilled' ? ai.value : null,
  };
}

export async function registerUser({ fullName, email, password }) {
  return safeFetchJson(`${BACKEND_URL}/auth/register`, {
    method: 'POST',
    credentials: 'include',
    body: JSON.stringify({ fullName, email, password }),
  });
}

export async function loginUser({ email, password }) {
  return safeFetchJson(`${BACKEND_URL}/auth/login`, {
    method: 'POST',
    credentials: 'include',
    body: JSON.stringify({ email, password }),
  });
}

export async function executeJavaSubmission({ sourceCode, questionText }) {
  return safeFetchJson(
    `${EXECUTION_URL}/execute`,
    {
      method: 'POST',
      body: JSON.stringify({ sourceCode, questionText }),
    },
    60000
  );
}

export async function requestTeacherExplanations({ sourceCode, questionText, steps, language }) {
  return safeFetchJson(
    `${AI_URL}/explain`,
    {
      method: 'POST',
      body: JSON.stringify({ sourceCode, questionText, steps, language }),
    },
    60000
  );
}

export async function askTeacherDoubt(payload) {
  return safeFetchJson(
    `${AI_URL}/doubt`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    60000
  );
}
