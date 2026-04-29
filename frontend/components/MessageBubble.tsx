"use client";

import { Bot, User } from "lucide-react";
import clsx from "clsx";

export interface MessageBubbleProps {
  role: "user" | "assistant";
  content: string;
  meta?: {
    model?: string;
    routed?: boolean;
    difficulty?: number;
  };
  streaming?: boolean;
}

function renderInline(text: string) {
  // very small markdown subset: **bold**, *italic*, `code`
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**")) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (p.startsWith("*") && p.endsWith("*") && p.length > 2)
      return <em key={i}>{p.slice(1, -1)}</em>;
    if (p.startsWith("`") && p.endsWith("`")) return <code key={i}>{p.slice(1, -1)}</code>;
    return <span key={i}>{p}</span>;
  });
}

function renderMarkdown(text: string) {
  // render fenced code blocks as <pre><code>, the rest with simple inline
  const blocks: React.ReactNode[] = [];
  const re = /```(\w+)?\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = re.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const chunk = text.slice(lastIndex, match.index);
      blocks.push(<TextBlock key={key++} text={chunk} />);
    }
    blocks.push(
      <pre key={key++}>
        <code>{match[2]}</code>
      </pre>
    );
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    blocks.push(<TextBlock key={key++} text={text.slice(lastIndex)} />);
  }
  return blocks;
}

function TextBlock({ text }: { text: string }) {
  // Split into paragraphs; treat lines starting with "- " as list items
  const paragraphs = text.split(/\n{2,}/);
  return (
    <>
      {paragraphs.map((para, i) => {
        const lines = para.split("\n");
        const listLines = lines.filter((l) => /^\s*[-*]\s+/.test(l));
        if (listLines.length === lines.filter(Boolean).length && listLines.length > 0) {
          return (
            <ul key={i}>
              {listLines.map((l, j) => (
                <li key={j}>{renderInline(l.replace(/^\s*[-*]\s+/, ""))}</li>
              ))}
            </ul>
          );
        }
        const numLines = lines.filter((l) => /^\s*\d+[.)]\s+/.test(l));
        if (numLines.length === lines.filter(Boolean).length && numLines.length > 0) {
          return (
            <ol key={i}>
              {numLines.map((l, j) => (
                <li key={j}>{renderInline(l.replace(/^\s*\d+[.)]\s+/, ""))}</li>
              ))}
            </ol>
          );
        }
        // headings
        if (para.startsWith("### ")) return <h3 key={i}>{renderInline(para.slice(4))}</h3>;
        if (para.startsWith("## ")) return <h2 key={i}>{renderInline(para.slice(3))}</h2>;
        if (para.startsWith("# ")) return <h1 key={i}>{renderInline(para.slice(2))}</h1>;
        return <p key={i}>{renderInline(para)}</p>;
      })}
    </>
  );
}

export default function MessageBubble({ role, content, meta, streaming }: MessageBubbleProps) {
  const isUser = role === "user";
  return (
    <div className={clsx("flex gap-3 reveal-item reveal-active", isUser && "flex-row-reverse")}>
      <div
        className={clsx(
          "flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border",
          isUser
            ? "bg-stone-900 text-stone-50 border-stone-900"
            : "bg-canvas text-stone-700 border-stone-400/40"
        )}
        aria-hidden
      >
        {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
      </div>
      <div
        className={clsx(
          "max-w-[78%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed lettio-prose",
          isUser
            ? "bg-stone-900 text-stone-50"
            : "bg-white/55 text-stone-800 border border-stone-300/40"
        )}
      >
        {renderMarkdown(content || (streaming ? "" : ""))}
        {streaming && (
          <span className="ml-1 inline-block h-3 w-1.5 align-middle bg-stone-500 animate-breathe" />
        )}
        {meta && !isUser && (
          <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-stone-300/50 pt-2 text-[10px] uppercase tracking-widest text-stone-500">
            {meta.model && <span>{meta.model}</span>}
            {meta.routed && <span className="text-emerald-700">→ fast routed</span>}
            {typeof meta.difficulty === "number" && (
              <span>difficulty {meta.difficulty.toFixed(2)}</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
