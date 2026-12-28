# How to Deploy CodeViz Permanently (Step-by-Step for Beginners)

You can deploy CodeViz permanently with a real HTTPS URL using free-tier cloud services (no credit card required for the core demo stack).

## Recommended Architecture

| Service | Host | Tier | Why |
| --- | --- | --- | --- |
| **React Frontend** | **Vercel** | Free forever | Fast global CDN, auto-HTTPS, zero sleep |
| **Execution Service (JDK 17 + Python)** | **Render** (Docker) | Free / Starter | Runs real `javac` + `java` inside Docker! |
| **AI Teacher Service (FastAPI)** | **Render** (Docker) | Free / Starter | Bilingual EN/TA + optional Gemini API key |
| **Spring Boot Backend + MySQL** *(optional)* | **Render** + **Aiven MySQL** | Free / Starter | Permanent accounts, saved lessons & history |

> **Honest note on free tiers:** Render free web services sleep after ~15 minutes of inactivity and take ~30–50 seconds to wake on the first request. For 24/7 instant wakeups, upgrade only those services to Render Starter.

---

## Step 1: Push CodeViz to GitHub

```powershell
cd C:\Users\HP\Documents\CodeViz
git init
git add .
git commit -m "Initial CodeViz full-stack app with Golden Box Story Mode"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/codeviz.git
git push -u origin main
```

---

## Step 2: Deploy Execution Service & AI Service on Render

1. Go to **https://render.com** and sign in with GitHub.
2. Click **New → Blueprint** and select your `codeviz` repository.
3. Render automatically reads [`render.yaml`](../../render.yaml)!
   - Deploy **`codeviz-execution-service`** (Wait: its Dockerfile includes Temurin **JDK 17**, so your deployed app will run real `javac` + `java` compilation!).
   - Deploy **`codeviz-ai-service`**.
   - *(Optional)* Set `LLM_PROVIDER=gemini` and your `GEMINI_API_KEY` (free tier at https://aistudio.google.com) on `codeviz-ai-service` for live LLM answers.
4. Copy the two generated URLs, e.g.:
   - `https://codeviz-execution-service.onrender.com`
   - `https://codeviz-ai-service.onrender.com`

---

## Step 3: Deploy Frontend Permanently on Vercel

1. Go to **https://vercel.com** and sign in with GitHub.
2. Click **Add New → Project** and import your `codeviz` repo.
3. Configure:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Add **Environment Variables** in Vercel:
   ```
   VITE_EXECUTION_URL=https://codeviz-execution-service.onrender.com
   VITE_AI_URL=https://codeviz-ai-service.onrender.com
   VITE_API_BASE_URL=https://codeviz-backend.onrender.com/api
   ```
5. Click **Deploy**! You get a permanent HTTPS URL like `https://codeviz-app.vercel.app`.

---

## Step 4: Allow Your Vercel URL in CORS

Go back to Render → **`codeviz-execution-service`** and **`codeviz-ai-service`** → **Environment** and set:
```
CORS_ALLOWED_ORIGINS=https://codeviz-app.vercel.app
```
Then click **Manual Deploy / Restart**.

---

## Step 5 (Optional): Permanent Accounts & History (MySQL + Spring Boot)

1. Create a free MySQL 8 database on **Aiven** (https://aiven.io) or **Railway**.
2. Import [`database/migrations/001_init_schema.sql`](../../database/migrations/001_init_schema.sql) and [`database/seed/001_seed_data.sql`](../../database/seed/001_seed_data.sql).
3. On Render's `codeviz-backend` service, set `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, `AI_SERVICE_URL`, `EXECUTION_SERVICE_URL`, and `CORS_ALLOWED_ORIGINS`.

> **Security Tip:** Never commit `.env` with real passwords or API keys to GitHub. Keep all secrets exclusively in Vercel / Render environment variables.
