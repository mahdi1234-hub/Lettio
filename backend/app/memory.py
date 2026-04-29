"""Lightweight conversation memory for adaptive mode.

The frontend keeps conversation history in localStorage and sends it on every
request, which makes the backend stateless and Cloud Run friendly. This module
extracts and applies persistent memory facts that the model emits in
<memory_update> blocks.
"""
from __future__ import annotations

import re
from typing import Iterable

MEMORY_BLOCK_RE = re.compile(r"<memory_update>(.*?)</memory_update>", re.DOTALL | re.IGNORECASE)


def extract_memory_update(answer: str) -> str | None:
    """Pull a <memory_update>...</memory_update> block out of an answer."""
    match = MEMORY_BLOCK_RE.search(answer or "")
    if not match:
        return None
    block = match.group(1).strip()
    return block or None


def strip_memory_block(answer: str) -> str:
    return MEMORY_BLOCK_RE.sub("", answer or "").strip()


def merge_memories(existing: Iterable[str], new_block: str | None) -> list[str]:
    """Deduplicate and cap memory entries at a sensible size."""
    out: list[str] = []
    seen: set[str] = set()
    for item in list(existing) + ([new_block] if new_block else []):
        if not item:
            continue
        key = item.strip().lower()
        if key in seen:
            continue
        seen.add(key)
        out.append(item.strip())
    # Cap memory at the last 10 entries to keep prompts compact
    return out[-10:]


def render_memory(items: Iterable[str]) -> str:
    items = [i for i in items if i]
    if not items:
        return ""
    bullet = "\n".join(f"- {i}" for i in items)
    return f"<memory>\n{bullet}\n</memory>"
