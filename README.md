# Lettio

End-to-end production-ready AI agent with a Next.js chat interface and a FastAPI backend, powered by **Cerebras `gpt-oss-120b`** with multi-mode reasoning:

| Mode | Purpose | Backbone |
|---|---|---|
| **Agent** | Balanced multi-step reasoning (default) | `gpt-oss-120b` + ReAct-style loop |
| **Fast Mode** | 2× faster, ~4× cheaper for simple queries | `llama3.1-8b` (RouteLLM-style auto-routing) |
| **Adaptive** | Self-improving, learns from conversation memory | `gpt-oss-120b` + reflective memory |
| **Long-Horizon** | Deep, multi-turn planning for complex tasks | `gpt-oss-120b` + plan/execute graph |
| **Causal** | Reasons about cause/effect, counterfactuals | `gpt-oss-120b` + causal-prompted CoT |

## Architecture

```
┌────────────────────┐      ┌─────────────────────────┐      ┌─────────────────┐
│  Next.js (Vercel)  │ ───▶ │  FastAPI (Cloud Run)    │ ───▶ │ Cerebras Cloud  │
│  Chat UI           │ SSE  │  Multi-mode reasoning   │      │ gpt-oss-120b    │
│  Inter / DM Sans   │      │  Streaming responses    │      │ llama3.1-8b     │
└────────────────────┘      └─────────────────────────┘      └─────────────────┘
```

- Frontend → Vercel (auto-deploys from `main`)
- Backend → Google Cloud Run (auto-deploys via GitHub Actions)
- LLM → Cerebras inference

## Stack

- **Frontend:** Next.js 14 App Router, Tailwind CSS, TypeScript, Iconify
- **Backend:** FastAPI, Python 3.11, `cerebras-cloud-sdk`, in-process router (RouteLLM-pattern)
- **Deploy:** Vercel + Cloud Run + GitHub Actions

## Local development

### Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
export CEREBRAS_API_KEY=csk_...
uvicorn app.main:app --reload --port 8080
```

### Frontend

```bash
cd frontend
npm install
echo 'NEXT_PUBLIC_API_URL=http://localhost:8080' > .env.local
npm run dev
```

Open http://localhost:3000.

## Deployment

### Backend → Cloud Run (one-time setup)

```bash
gcloud auth activate-service-account --key-file=lettio-key.json
gcloud config set project gen-lang-client-0562712520
gcloud services enable run.googleapis.com artifactregistry.googleapis.com cloudbuild.googleapis.com
gcloud artifacts repositories create lettio --repository-format=docker --location=us-central1 || true
gcloud builds submit backend --tag us-central1-docker.pkg.dev/gen-lang-client-0562712520/lettio/api:latest
gcloud run deploy lettio-api \
  --image us-central1-docker.pkg.dev/gen-lang-client-0562712520/lettio/api:latest \
  --region us-central1 --allow-unauthenticated \
  --set-env-vars CEREBRAS_API_KEY=$CEREBRAS_API_KEY
```

### Frontend → Vercel

```bash
cd frontend
vercel --prod
```

Set `NEXT_PUBLIC_API_URL` in Vercel project settings to the Cloud Run URL.

## License

MIT
