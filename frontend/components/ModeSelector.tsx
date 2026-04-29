"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Bot, Zap, RefreshCcw, GitBranch, Telescope, Check } from "lucide-react";
import clsx from "clsx";
import type { ModeName } from "@/lib/api";

interface Props {
  value: ModeName;
  onChange: (m: ModeName) => void;
}

const MODES: {
  name: ModeName;
  label: string;
  badge?: string;
  description: string;
  Icon: typeof Bot;
}[] = [
  {
    name: "agent",
    label: "Agent",
    description: "Fast and good at long-horizon planning",
    Icon: Bot,
  },
  {
    name: "fast",
    label: "Fast Mode",
    badge: "New",
    description: "~2× faster, 4× more efficient, same intelligence",
    Icon: Zap,
  },
  {
    name: "adaptive",
    label: "Adaptive",
    description: "Self-improving — learns from this conversation",
    Icon: RefreshCcw,
  },
  {
    name: "long_horizon",
    label: "Long-Horizon",
    description: "Deep multi-step deliberation for complex tasks",
    Icon: Telescope,
  },
  {
    name: "causal",
    label: "Causal",
    description: "Reasons about cause/effect and counterfactuals",
    Icon: GitBranch,
  },
];

export default function ModeSelector({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const current = MODES.find((m) => m.name === value) ?? MODES[0];
  const CurrentIcon = current.Icon;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full border border-stone-400/30 bg-canvas/80 backdrop-blur-sm px-4 py-2 text-sm text-stone-700 hover:border-stone-500/50 hover:bg-stone-200/60 transition-all"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <CurrentIcon className="h-4 w-4 text-stone-500" />
        <span className="font-medium tracking-tightish">{current.label}</span>
        {current.badge && (
          <span className="rounded-full bg-emerald-700/90 px-2 py-0.5 text-[10px] font-medium uppercase tracking-widest text-emerald-50">
            {current.badge}
          </span>
        )}
        <ChevronDown
          className={clsx("h-4 w-4 text-stone-500 transition-transform", open && "rotate-180")}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute right-0 z-30 mt-2 w-[340px] overflow-hidden rounded-2xl border border-stone-400/20 bg-stone-900/95 text-stone-100 shadow-2xl backdrop-blur-md"
        >
          <div className="px-4 py-3 text-[11px] uppercase tracking-widest text-stone-400">
            Reasoning mode
          </div>
          <ul className="max-h-[420px] overflow-y-auto lettio-scroll pb-2">
            {MODES.map((m) => {
              const ItemIcon = m.Icon;
              const active = m.name === value;
              return (
                <li key={m.name}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    onClick={() => {
                      onChange(m.name);
                      setOpen(false);
                    }}
                    className={clsx(
                      "flex w-full items-start gap-3 px-4 py-3 text-left transition-colors",
                      active ? "bg-stone-800/80" : "hover:bg-stone-800/50"
                    )}
                  >
                    <span className="mt-0.5 rounded-md bg-stone-800/80 p-1.5">
                      <ItemIcon className="h-4 w-4 text-stone-200" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-stone-50">{m.label}</span>
                        {m.badge && (
                          <span className="rounded-full bg-emerald-600/30 px-2 py-0.5 text-[10px] font-medium uppercase tracking-widest text-emerald-200">
                            {m.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-stone-400 leading-snug mt-0.5">{m.description}</p>
                    </div>
                    {active && <Check className="h-4 w-4 mt-1 text-emerald-300" />}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="border-t border-stone-700/60 px-4 py-3 text-[11px] text-stone-400 leading-snug">
            Powered by Cerebras <span className="text-stone-200">gpt-oss-120b</span> + auto-routing.
          </div>
        </div>
      )}
    </div>
  );
}
