"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, Sparkles, Eraser } from "lucide-react";
import clsx from "clsx";
import ModeSelector from "./ModeSelector";
import MessageBubble from "./MessageBubble";
import PartnersMarquee from "./PartnersMarquee";
import { streamChat, type ChatMessage, type ModeName, type StreamMeta } from "@/lib/api";

interface UiMessage extends ChatMessage {
  id: string;
  meta?: StreamMeta;
  streaming?: boolean;
}

const MEMORY_KEY = "lettio.memory.v1";
const HISTORY_KEY = "lettio.history.v1";
const MODE_KEY = "lettio.mode.v1";

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

const SUGGESTIONS = [
  "Explain causal vs. correlational reasoning with one concrete example.",
  "Plan a 5-step strategy to launch an open-source AI product.",
  "Why does attention scale quadratically with sequence length?",
  "Summarize the difference between Cerebras and traditional GPU inference.",
];

export default function ChatUI() {
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [mode, setMode] = useState<ModeName>("agent");
  const [input, setInput] = useState("");
  const [memory, setMemory] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const abortRef = useRef<null | (() => void)>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Restore from localStorage
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const m = window.localStorage.getItem(MEMORY_KEY);
      if (m) setMemory(JSON.parse(m));
      const h = window.localStorage.getItem(HISTORY_KEY);
      if (h) setMessages(JSON.parse(h));
      const md = window.localStorage.getItem(MODE_KEY) as ModeName | null;
      if (md) setMode(md);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(MEMORY_KEY, JSON.stringify(memory));
  }, [memory]);
  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(HISTORY_KEY, JSON.stringify(messages));
  }, [messages]);
  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(MODE_KEY, mode);
  }, [mode]);

  // Auto-scroll on new tokens
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages]);

  const submit = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || busy) return;

      const userMsg: UiMessage = { id: uid(), role: "user", content: trimmed };
      const assistantMsg: UiMessage = {
        id: uid(),
        role: "assistant",
        content: "",
        streaming: true,
      };
      const next = [...messages, userMsg, assistantMsg];
      setMessages(next);
      setInput("");
      setBusy(true);

      const apiMessages: ChatMessage[] = next
        .filter((m) => m.role === "user" || m.role === "assistant")
        .filter((m) => m.id !== assistantMsg.id)
        .map(({ role, content }) => ({ role, content }));

      let buffer = "";
      let metaCache: StreamMeta | undefined;

      const abort = streamChat(
        { messages: apiMessages, mode, memory, auto_route: true },
        {
          onMeta: (meta) => {
            metaCache = meta;
            setMessages((cur) =>
              cur.map((m) => (m.id === assistantMsg.id ? { ...m, meta } : m))
            );
          },
          onToken: (text) => {
            buffer += text;
            setMessages((cur) =>
              cur.map((m) => (m.id === assistantMsg.id ? { ...m, content: buffer } : m))
            );
          },
          onDone: ({ content, memory: newMem }) => {
            setMessages((cur) =>
              cur.map((m) =>
                m.id === assistantMsg.id
                  ? { ...m, content: content || buffer, streaming: false, meta: metaCache }
                  : m
              )
            );
            setMemory(newMem);
            setBusy(false);
            abortRef.current = null;
          },
          onError: (err) => {
            setMessages((cur) =>
              cur.map((m) =>
                m.id === assistantMsg.id
                  ? {
                      ...m,
                      content: `_Error: ${err}_`,
                      streaming: false,
                    }
                  : m
              )
            );
            setBusy(false);
            abortRef.current = null;
          },
        }
      );
      abortRef.current = abort;
    },
    [busy, memory, messages, mode]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submit(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit(input);
    }
  };

  const clearAll = () => {
    abortRef.current?.();
    setMessages([]);
    setMemory([]);
    setBusy(false);
  };

  const placeholder = useMemo(() => {
    switch (mode) {
      case "fast":
        return "Ask a quick question…";
      case "long_horizon":
        return "Describe a complex multi-step task…";
      case "adaptive":
        return "Talk to Lettio — it remembers across turns…";
      case "causal":
        return "Ask about cause, effect, or counterfactuals…";
      default:
        return "Ask anything…";
    }
  }, [mode]);

  return (
    <section
      className="relative min-h-screen w-full overflow-hidden bg-canvas px-6 pt-20 pb-32 md:px-12 md:py-20 text-stone-800"
      style={{ fontFamily: "Inter, sans-serif" }}
    >
      {/* Top bar */}
      <div className="reveal-item reveal-active mb-10 flex items-center justify-between border-b border-stone-300/50 pb-6 md:mb-16">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-900 text-stone-50">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <div className="font-display text-xl text-stone-900" style={{ letterSpacing: "-0.04em" }}>
              Lettio
            </div>
            <div className="text-[11px] uppercase tracking-widest text-stone-500">
              // Adaptive · Causal · Long-Horizon
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={clearAll}
            className="hidden md:flex items-center gap-2 rounded-full border border-stone-400/30 px-3 py-2 text-xs uppercase tracking-widest text-stone-500 hover:bg-stone-200 transition-colors"
            aria-label="Clear conversation and memory"
          >
            <Eraser className="h-3.5 w-3.5" /> Reset
          </button>
          <ModeSelector value={mode} onChange={setMode} />
        </div>
      </div>

      {/* Hero (only when no messages) */}
      {messages.length === 0 && (
        <div className="reveal-item reveal-active delay-100 mx-auto max-w-3xl pt-4">
          <p
            className="font-display text-3xl font-light leading-tight text-stone-900 md:text-5xl lg:text-[3.25rem] lg:leading-[1.15]"
            style={{ letterSpacing: "-0.05em" }}
          >
            A reasoning agent that adapts, plans, and routes — built for production.
          </p>
          <p className="mt-6 text-base text-stone-600 md:text-lg leading-relaxed" style={{ letterSpacing: "-0.025em" }}>
            Lettio combines five reasoning modes on top of Cerebras{" "}
            <span className="text-stone-900">gpt-oss-120b</span>. Easy queries auto-route to a fast 8B model;
            complex ones unlock long-horizon planning. Memory persists across the conversation in Adaptive mode.
          </p>

          <div className="mt-10 grid gap-3 md:grid-cols-2">
            {SUGGESTIONS.map((s, i) => (
              <button
                key={s}
                onClick={() => submit(s)}
                className={clsx(
                  "reveal-item reveal-active group rounded-2xl border border-stone-300/60 bg-white/40 p-4 text-left text-sm text-stone-700 transition hover:border-stone-500/40 hover:bg-white/80",
                  `delay-${(i + 2) * 100}`
                )}
              >
                <span className="block leading-snug">{s}</span>
                <span className="mt-2 inline-block text-[11px] uppercase tracking-widest text-stone-400 group-hover:text-stone-600">
                  Try it →
                </span>
              </button>
            ))}
          </div>

          <PartnersMarquee />
        </div>
      )}

      {/* Conversation */}
      {messages.length > 0 && (
        <div
          ref={scrollRef}
          className="lettio-scroll mx-auto flex max-h-[calc(100vh-260px)] max-w-3xl flex-col gap-6 overflow-y-auto pr-1"
        >
          {messages.map((m) => (
            <MessageBubble
              key={m.id}
              role={m.role as "user" | "assistant"}
              content={m.content}
              meta={m.meta}
              streaming={m.streaming}
            />
          ))}
        </div>
      )}

      {/* Composer */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-stone-300/50 bg-canvas/85 backdrop-blur-md">
        <form
          onSubmit={handleSubmit}
          className="mx-auto flex max-w-3xl items-end gap-2 px-4 py-4 md:px-0"
        >
          <div className="relative flex-1 rounded-2xl border border-stone-300/70 bg-white/70 px-4 py-3 shadow-sm focus-within:border-stone-500/70">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              rows={1}
              className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-stone-900 outline-none placeholder:text-stone-400"
              style={{ maxHeight: "180px" }}
              aria-label="Message Lettio"
              disabled={busy}
            />
            <div className="mt-2 flex items-center justify-between text-[11px] uppercase tracking-widest text-stone-400">
              <span>
                {memory.length > 0 ? `Memory: ${memory.length} fact${memory.length === 1 ? "" : "s"}` : "Press Enter to send · Shift+Enter for newline"}
              </span>
              <span>Ctrl+I</span>
            </div>
          </div>
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className={clsx(
              "flex h-11 w-11 items-center justify-center rounded-full transition-all",
              busy || !input.trim()
                ? "bg-stone-300 text-stone-500"
                : "bg-stone-900 text-stone-50 hover:bg-stone-800"
            )}
            aria-label="Send message"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        </form>
      </div>
    </section>
  );
}
