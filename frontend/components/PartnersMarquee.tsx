"use client";

const PARTNERS = [
  { label: "Cerebras", glyph: "C" },
  { label: "OpenAI", glyph: "OAI" },
  { label: "Vercel", glyph: "▲" },
  { label: "Cloud Run", glyph: "GCP" },
  { label: "FastAPI", glyph: "F" },
  { label: "Next.js", glyph: "N" },
];

function Row({ aria = false }: { aria?: boolean }) {
  return (
    <div
      className="flex shrink-0 animate-scrollPartners items-center gap-12 pr-12 opacity-60 transition-all duration-500 hover:opacity-100"
      aria-hidden={aria}
    >
      {PARTNERS.map((p) => (
        <span
          key={p.label}
          className="flex items-center gap-2 text-stone-700"
        >
          <span className="font-display text-2xl text-stone-900">{p.glyph}</span>
          <span className="text-xs uppercase tracking-widest">{p.label}</span>
        </span>
      ))}
    </div>
  );
}

export default function PartnersMarquee() {
  return (
    <div className="reveal-item reveal-active delay-200 mt-12 border-t border-stone-300/50 pt-8">
      <p className="mb-4 text-xs uppercase tracking-widest text-stone-400">
        Built on
      </p>
      <div
        className="group relative flex w-full overflow-hidden"
        style={{
          maskImage:
            "linear-gradient(to right, transparent, black 20%, black 80%, transparent)",
          WebkitMaskImage:
            "linear-gradient(to right, transparent, black 20%, black 80%, transparent)",
        }}
      >
        <Row />
        <Row aria />
      </div>
    </div>
  );
}
