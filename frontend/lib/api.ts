export type ModeName = "agent" | "fast" | "adaptive" | "long_horizon" | "causal";

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface ModeInfo {
  name: ModeName;
  model: string;
  description: string;
  temperature: number;
  max_tokens: number;
}

export interface StreamMeta {
  model: string;
  mode: ModeName;
  routed: boolean;
  difficulty: number;
}

const API_URL =
  (typeof process !== "undefined" && process.env.NEXT_PUBLIC_API_URL) ||
  "http://localhost:8080";

export async function fetchModes(): Promise<ModeInfo[]> {
  const res = await fetch(`${API_URL}/modes`, { cache: "no-store" });
  if (!res.ok) throw new Error("Failed to load modes");
  return res.json();
}

export interface StreamCallbacks {
  onMeta?: (meta: StreamMeta) => void;
  onToken?: (text: string) => void;
  onDone?: (final: { content: string; memory: string[] }) => void;
  onError?: (err: string) => void;
}

/**
 * Stream a chat completion from the backend over Server-Sent Events.
 * Returns an `abort()` function the caller can use to cancel mid-stream.
 */
export function streamChat(
  body: {
    messages: ChatMessage[];
    mode: ModeName;
    memory: string[];
    auto_route: boolean;
  },
  cb: StreamCallbacks
): () => void {
  const controller = new AbortController();

  (async () => {
    try {
      const res = await fetch(`${API_URL}/chat/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const txt = await res.text().catch(() => "request failed");
        cb.onError?.(txt || `HTTP ${res.status}`);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        // Parse SSE events split by blank line
        const events = buffer.split(/\r?\n\r?\n/);
        buffer = events.pop() ?? "";
        for (const ev of events) {
          if (!ev.trim()) continue;
          const lines = ev.split(/\r?\n/);
          let event = "message";
          let data = "";
          for (const line of lines) {
            if (line.startsWith("event:")) event = line.slice(6).trim();
            else if (line.startsWith("data:")) data += line.slice(5).trim();
          }
          if (!data) continue;
          try {
            const parsed = JSON.parse(data);
            if (event === "meta") cb.onMeta?.(parsed);
            else if (event === "token") cb.onToken?.(parsed.text ?? "");
            else if (event === "done") cb.onDone?.(parsed);
            else if (event === "error") cb.onError?.(parsed.message ?? "stream error");
          } catch {
            // ignore non-JSON keepalives
          }
        }
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      cb.onError?.((err as Error).message);
    }
  })();

  return () => controller.abort();
}
