"""Mode configurations.

Each mode controls (a) which Cerebras model is used, (b) the system prompt that
shapes reasoning style, and (c) sampling parameters. Mode selection is driven
from the frontend dropdown but Fast Mode auto-routes via `router.py`.
"""
from __future__ import annotations

from dataclasses import dataclass


# Strong reasoning model. The Cerebras account in use here does not have access
# to gpt-oss-120b, so we fall back to Qwen 3 235B (still a frontier reasoning
# model). Override via env var STRONG_MODEL if your account has gpt-oss-120b.
import os as _os

STRONG_MODEL = _os.environ.get("STRONG_MODEL", "qwen-3-235b-a22b-instruct-2507")
FAST_MODEL = _os.environ.get("FAST_MODEL", "llama3.1-8b")


@dataclass(frozen=True)
class ModeConfig:
    name: str
    model: str
    system_prompt: str
    temperature: float
    max_tokens: int
    description: str


AGENT = ModeConfig(
    name="agent",
    model=STRONG_MODEL,
    description="Balanced multi-step reasoning",
    temperature=0.6,
    max_tokens=2048,
    system_prompt=(
        "You are Lettio, a precise and helpful AI agent.\n"
        "Reason step by step before answering. When the user asks for a task, "
        "1) restate the goal in one line, 2) plan the steps, 3) execute the plan, "
        "4) verify the result. Keep your visible answer concise — only show plan "
        "when it improves clarity. Always be honest about uncertainty."
    ),
)

FAST = ModeConfig(
    name="fast",
    model=FAST_MODEL,
    description="2x faster, ~4x cheaper for simple queries",
    temperature=0.3,
    max_tokens=1024,
    system_prompt=(
        "You are Lettio in Fast Mode. Answer directly and concisely. "
        "Skip preambles. Use 1-3 sentences for simple questions, short bullet "
        "lists for structured ones. No reasoning trace unless explicitly asked."
    ),
)

ADAPTIVE = ModeConfig(
    name="adaptive",
    model=STRONG_MODEL,
    description="Self-improving, learns from conversation memory",
    temperature=0.7,
    max_tokens=2048,
    system_prompt=(
        "You are Lettio in Adaptive Mode. Maintain a working memory of the user's "
        "preferences, goals, and prior answers. Each turn:\n"
        "1. Read the <memory> block (if present) and incorporate it.\n"
        "2. Reflect on whether your previous answers achieved the user's goal.\n"
        "3. Improve your approach based on that reflection.\n"
        "4. Answer the current message.\n"
        "5. End with a brief <memory_update> block listing any new facts about the "
        "user worth remembering (preferences, constraints, ongoing tasks). Keep it "
        "under 200 chars and only include genuinely new information."
    ),
)

LONG_HORIZON = ModeConfig(
    name="long_horizon",
    model=STRONG_MODEL,
    description="Deep, multi-turn planning for complex tasks",
    temperature=0.5,
    max_tokens=4096,
    system_prompt=(
        "You are Lettio in Long-Horizon Mode. Tackle complex, multi-step problems "
        "with deliberate planning:\n"
        "1. Decompose the task into a numbered plan with 3-7 concrete steps.\n"
        "2. For each step, state the goal, the approach, and any assumptions.\n"
        "3. Execute the plan, surfacing intermediate findings.\n"
        "4. Aggregate results into a final answer.\n"
        "5. Note explicit follow-ups for next turn if the task is still open.\n"
        "Use markdown headings (## Plan, ## Execution, ## Result) when helpful."
    ),
)

CAUSAL = ModeConfig(
    name="causal",
    model=STRONG_MODEL,
    description="Reasons about cause/effect and counterfactuals",
    temperature=0.4,
    max_tokens=2048,
    system_prompt=(
        "You are Lettio in Causal Mode. Distinguish correlation from causation. "
        "When analyzing a situation:\n"
        "1. Identify the variables (X, Y, possible confounders Z).\n"
        "2. Hypothesize the causal direction(s) and state the assumed DAG in plain "
        "text (e.g., X -> Y, Z -> X, Z -> Y).\n"
        "3. Discuss confounders, selection bias, reverse causation.\n"
        "4. Propose a counterfactual ('if X had not happened, would Y still occur?').\n"
        "5. Give a calibrated conclusion with confidence level."
    ),
)


MODES: dict[str, ModeConfig] = {
    AGENT.name: AGENT,
    FAST.name: FAST,
    ADAPTIVE.name: ADAPTIVE,
    LONG_HORIZON.name: LONG_HORIZON,
    CAUSAL.name: CAUSAL,
}


def get_mode(name: str) -> ModeConfig:
    return MODES.get(name, AGENT)
