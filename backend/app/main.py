"""FastAPI entrypoint.

Exposes:
- GET  /         basic info
- GET  /health   health check
- GET  /modes    available reasoning modes
- POST /chat     non-streaming chat completion
- POST /chat/stream  Server-Sent Events streaming completion
"""
from __future__ import annotations

import asyncio
import json
import os
import time
from typing import AsyncIterator, Literal

from cerebras.cloud.sdk import AsyncCerebras
from cerebras.cloud.sdk import APIStatusError, RateLimitError
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sse_starlette.sse import EventSourceResponse

from .memory import (
    extract_memory_update,
    merge_memories,
    render_memory,
    strip_memory_block,
)
from .modes import FAST_MODEL, MODES, STRONG_MODEL, get_mode
from .router import difficulty_score, route_model

CEREBRAS_API_KEY = os.environ.get("CEREBRAS_API_KEY", "")
ALLOWED_ORIGINS = [o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "*").split(",")]

app = FastAPI(
    title="Lettio API",
    version="1.0.0",
    description="Multi-mode AI agent powered by Cerebras gpt-oss",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _client() -> AsyncCerebras:
    if not CEREBRAS_API_KEY:
        raise HTTPException(
            status_code=500,
            detail="CEREBRAS_API_KEY is not configured on the server.",
        )
    return AsyncCerebras(api_key=CEREBRAS_API_KEY, max_retries=0)


async def _create_completion(client: AsyncCerebras, *, retries: int = 3, **kwargs):
    """Wrap chat.completions.create with backoff on transient 429/5xx errors."""
    delay = 0.8
    last_exc: Exception | None = None
    for attempt in range(retries + 1):
        try:
            return await client.chat.completions.create(**kwargs)
        except RateLimitError as exc:
            last_exc = exc
        except APIStatusError as exc:
            if exc.status_code and 500 <= exc.status_code < 600:
                last_exc = exc
            else:
                raise
        if attempt < retries:
            await asyncio.sleep(delay)
            delay = min(delay * 2, 6.0)
    assert last_exc is not None
    raise last_exc


# ---------- schemas ----------

ModeName = Literal["agent", "fast", "adaptive", "long_horizon", "causal"]


class Message(BaseModel):
    role: Literal["system", "user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    messages: list[Message] = Field(..., min_length=1)
    mode: ModeName = "agent"
    memory: list[str] = Field(default_factory=list)
    auto_route: bool = Field(
        default=True,
        description="Allow the in-process router to downgrade easy queries to fast model.",
    )


class ChatResponse(BaseModel):
    content: str
    model_used: str
    mode: str
    routed: bool
    difficulty: float
    memory: list[str]
    elapsed_ms: int


# ---------- helpers ----------

def _build_messages(req: ChatRequest) -> list[dict]:
    cfg = get_mode(req.mode)
    system_text = cfg.system_prompt

    # Inject persistent memory for adaptive mode
    if req.mode == "adaptive" and req.memory:
        system_text = system_text + "\n\n" + render_memory(req.memory)

    out: list[dict] = [{"role": "system", "content": system_text}]
    for m in req.messages:
        if m.role == "system":
            # User-supplied system prompts are appended to ours, not replaced
            out[0]["content"] = out[0]["content"] + "\n\n" + m.content
        else:
            out.append({"role": m.role, "content": m.content})
    return out


def _select_model(req: ChatRequest) -> tuple[str, bool, float]:
    """Return (model, routed_to_fast, difficulty_score)."""
    cfg = get_mode(req.mode)

    last_user = next((m.content for m in reversed(req.messages) if m.role == "user"), "")
    score = difficulty_score(last_user)

    if req.mode == "fast":
        # Fast mode hard-pins the small model
        return FAST_MODEL, False, score

    if req.auto_route and req.mode == "agent":
        # Only the default agent mode opts into auto-routing
        chosen = route_model(last_user, FAST_MODEL, STRONG_MODEL)
        return chosen, chosen == FAST_MODEL, score

    return cfg.model, False, score


# ---------- routes ----------

@app.get("/")
async def root() -> dict:
    return {
        "service": "Lettio API",
        "version": "1.0.0",
        "modes": list(MODES.keys()),
    }


@app.get("/health")
async def health() -> dict:
    return {"status": "ok", "cerebras_key_configured": bool(CEREBRAS_API_KEY)}


@app.get("/modes")
async def modes() -> list[dict]:
    return [
        {
            "name": m.name,
            "model": m.model,
            "description": m.description,
            "temperature": m.temperature,
            "max_tokens": m.max_tokens,
        }
        for m in MODES.values()
    ]


@app.post("/chat", response_model=ChatResponse)
async def chat(req: ChatRequest) -> ChatResponse:
    cfg = get_mode(req.mode)
    model, routed, score = _select_model(req)
    messages = _build_messages(req)

    started = time.time()
    client = _client()
    try:
        completion = await _create_completion(
            client,
            model=model,
            messages=messages,
            temperature=cfg.temperature,
            max_tokens=cfg.max_tokens,
            stream=False,
        )
    except Exception as exc:  # cerebras SDK raises various subclasses
        raise HTTPException(status_code=502, detail=f"Cerebras error: {exc}") from exc

    raw = completion.choices[0].message.content or ""
    memory_update = extract_memory_update(raw) if req.mode == "adaptive" else None
    visible = strip_memory_block(raw)
    new_memory = merge_memories(req.memory, memory_update) if req.mode == "adaptive" else req.memory

    return ChatResponse(
        content=visible,
        model_used=model,
        mode=req.mode,
        routed=routed,
        difficulty=round(score, 3),
        memory=new_memory,
        elapsed_ms=int((time.time() - started) * 1000),
    )


async def _sse_stream(req: ChatRequest) -> AsyncIterator[dict]:
    cfg = get_mode(req.mode)
    model, routed, score = _select_model(req)
    messages = _build_messages(req)

    yield {
        "event": "meta",
        "data": json.dumps(
            {
                "model": model,
                "mode": req.mode,
                "routed": routed,
                "difficulty": round(score, 3),
            }
        ),
    }

    client = _client()
    full_text = ""
    try:
        stream = await _create_completion(
            client,
            model=model,
            messages=messages,
            temperature=cfg.temperature,
            max_tokens=cfg.max_tokens,
            stream=True,
        )
        async for chunk in stream:
            if not chunk.choices:
                continue
            delta = chunk.choices[0].delta.content or ""
            if not delta:
                continue
            full_text += delta
            yield {"event": "token", "data": json.dumps({"text": delta})}
    except Exception as exc:
        yield {"event": "error", "data": json.dumps({"message": str(exc)})}
        return

    memory_update = extract_memory_update(full_text) if req.mode == "adaptive" else None
    visible = strip_memory_block(full_text)
    new_memory = merge_memories(req.memory, memory_update) if req.mode == "adaptive" else req.memory

    yield {
        "event": "done",
        "data": json.dumps(
            {
                "content": visible,
                "memory": new_memory,
            }
        ),
    }


@app.post("/chat/stream")
async def chat_stream(req: ChatRequest):
    return EventSourceResponse(_sse_stream(req))
