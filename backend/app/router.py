"""RouteLLM-style query router.

Inspired by the RouteLLM paper (Ong et al., 2024 — https://arxiv.org/abs/2406.18665):
route easy queries to a small/fast model, hard queries to a strong model. We use
a heuristic scorer that looks at length, question complexity markers, and the
presence of multi-step indicators. This keeps routing in-process (no extra
service) and makes Fast Mode usable as a default.
"""
from __future__ import annotations

import re

# Markers that suggest the query needs the strong model
STRONG_MARKERS = (
    "explain", "compare", "analyze", "design", "architect", "trade-off", "tradeoff",
    "step by step", "step-by-step", "walk me through", "prove", "derive", "why does",
    "how would", "plan", "strategy", "optimize", "debug", "refactor", "architecture",
    "causal", "counterfactual", "implications", "implement", "write code", "function",
    "class", "algorithm",
)

# Markers that strongly suggest a simple/fast query
FAST_MARKERS = (
    "what is", "who is", "when did", "where is", "define", "spelling of",
    "translate", "list", "yes or no",
)


def difficulty_score(text: str) -> float:
    """Return a 0..1 score where 1.0 = definitely needs the strong model."""
    if not text:
        return 0.0
    t = text.lower()
    n_words = len(t.split())

    # Length component: long inputs likely complex
    length = min(n_words / 80.0, 1.0) * 0.45

    # Strong-marker component
    strong_hits = sum(1 for m in STRONG_MARKERS if m in t)
    strong = min(strong_hits / 3.0, 1.0) * 0.4

    # Fast-marker component (negative)
    fast_hits = sum(1 for m in FAST_MARKERS if m in t)
    fast = min(fast_hits / 2.0, 1.0) * 0.3

    # Multi-question component
    n_questions = t.count("?") + len(re.findall(r"\n\s*\d+[.)]", t))
    questions = min(n_questions / 3.0, 1.0) * 0.15

    score = max(0.0, length + strong + questions - fast)
    return min(score, 1.0)


def should_use_strong(text: str, threshold: float = 0.35) -> bool:
    return difficulty_score(text) >= threshold


def route_model(text: str, fast_model: str, strong_model: str, threshold: float = 0.35) -> str:
    """Pick a model based on the heuristic score."""
    return strong_model if should_use_strong(text, threshold) else fast_model
