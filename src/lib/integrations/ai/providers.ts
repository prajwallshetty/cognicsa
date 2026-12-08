import "server-only";

export type LlmProvider = "groq" | "openai" | "anthropic" | "gemini";
export const llmProviders: LlmProvider[] = ["groq", "openai", "anthropic", "gemini"];
export const llmProviderLabels: Record<LlmProvider, string> = { groq: "Groq", openai: "OpenAI", anthropic: "Claude", gemini: "Gemini" };

/** Groq models preferred for SEO work when a Groq key is first connected (first one available wins). */
export const groqPreferred = ["llama-3.3-70b-versatile", "openai/gpt-oss-120b", "moonshotai/kimi-k2-instruct", "openai/gpt-oss-20b", "llama-3.1-8b-instant"];
/** Groq's model list also contains speech and safety models that cannot write text. */
export const isGroqChatModel = (id: string) => !/whisper|tts|playai|orpheus|guard|prompt-guard|distil/i.test(id);

export type LlmRequest = { model: string; system?: string; prompt: string; maxTokens: number; json?: boolean };
export type LlmResult = { text: string; inputTokens: number; outputTokens: number; headers?: Record<string, string> };

/** A provider call that failed, with enough detail for the orchestrator to decide whether to retry, wait or fall back. */
export class ProviderHttpError extends Error {
  constructor(message: string, readonly status: number, readonly retryAfterMs: number | null, readonly body: string) {
    super(message);
  }
}

// Base URLs can be overridden (proxies, Azure OpenAI gateways, test doubles).
const base = {
  groq: () => (process.env.GROQ_BASE_URL || "https://api.groq.com/openai/v1").replace(/\/$/, ""),
  openai: () => (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, ""),
  anthropic: () => (process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com").replace(/\/$/, ""),
  gemini: () => (process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com").replace(/\/$/, ""),
};

const wanted = /^(x-ratelimit-|retry-after)/i;

async function http(url: string, init: RequestInit & { timeoutMs?: number }) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(init.timeoutMs ?? 120_000) });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {}
  const headers: Record<string, string> = {};
  res.headers.forEach((v, k) => { if (wanted.test(k)) headers[k.toLowerCase()] = v; });
  if (!res.ok) {
    const msg = (json as { error?: { message?: string } | string })?.error;
    const ra = Number(headers["retry-after"]);
    throw new ProviderHttpError(`HTTP ${res.status}: ${typeof msg === "string" ? msg : (msg?.message ?? text.slice(0, 200))}`, res.status, Number.isFinite(ra) && ra > 0 ? ra * 1000 : null, text.slice(0, 2000));
  }
  const out = (json ?? {}) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  Object.defineProperty(out, "__headers", { value: headers, enumerable: false });
  return out;
}

export async function callProvider(provider: LlmProvider, apiKey: string, r: LlmRequest): Promise<LlmResult> {
  if (provider === "openai" || provider === "groq") {
    // Groq exposes an OpenAI-compatible Chat Completions API.
    const j = await http(`${base[provider]()}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: r.model,
        max_completion_tokens: r.maxTokens,
        ...(r.json ? { response_format: { type: "json_object" } } : {}),
        messages: [...(r.system ? [{ role: "system", content: r.system }] : []), { role: "user", content: r.prompt }],
      }),
    });
    return { text: j.choices?.[0]?.message?.content ?? "", inputTokens: j.usage?.prompt_tokens ?? 0, outputTokens: j.usage?.completion_tokens ?? 0, headers: j.__headers };
  }
  if (provider === "anthropic") {
    const j = await http(`${base.anthropic()}/v1/messages`, {
      method: "POST",
      headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
      body: JSON.stringify({ model: r.model, max_tokens: r.maxTokens, ...(r.system ? { system: r.system } : {}), messages: [{ role: "user", content: r.prompt }] }),
    });
    const text = (j.content as { type: string; text?: string }[] | undefined)?.filter((c) => c.type === "text").map((c) => c.text).join("") ?? "";
    return { text, inputTokens: j.usage?.input_tokens ?? 0, outputTokens: j.usage?.output_tokens ?? 0 };
  }
  const j = await http(`${base.gemini()}/v1beta/models/${encodeURIComponent(r.model)}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      ...(r.system ? { systemInstruction: { parts: [{ text: r.system }] } } : {}),
      contents: [{ role: "user", parts: [{ text: r.prompt }] }],
      // 2.5 Flash-class models count hidden "thinking" tokens against maxOutputTokens; switching it off keeps JSON replies complete.
      generationConfig: { maxOutputTokens: r.maxTokens, ...(r.json ? { responseMimeType: "application/json" } : {}), ...(/2\.5-flash/.test(r.model) ? { thinkingConfig: { thinkingBudget: 0 } } : {}) },
    }),
  });
  const text = (j.candidates?.[0]?.content?.parts as { text?: string }[] | undefined)?.map((p) => p.text ?? "").join("") ?? "";
  return { text, inputTokens: j.usageMetadata?.promptTokenCount ?? 0, outputTokens: j.usageMetadata?.candidatesTokenCount ?? 0, headers: j.__headers };
}

/** Validates a key by listing models (no tokens spent). Returns model ids for the model pickers. */
export async function testProvider(provider: LlmProvider, apiKey: string): Promise<{ ok: true; models: string[] } | { ok: false; error: string }> {
  try {
    if (provider === "openai" || provider === "groq") {
      const j = await http(`${base[provider]()}/models`, { headers: { Authorization: `Bearer ${apiKey}` }, timeoutMs: 20_000 });
      const ids = (j.data as { id: string }[]).map((m) => m.id).sort();
      return { ok: true, models: provider === "groq" ? ids.filter(isGroqChatModel) : ids };
    }
    if (provider === "anthropic") {
      const j = await http(`${base.anthropic()}/v1/models?limit=100`, { headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01" }, timeoutMs: 20_000 });
      return { ok: true, models: (j.data as { id: string }[]).map((m) => m.id) };
    }
    const j = await http(`${base.gemini()}/v1beta/models?pageSize=200`, { headers: { "x-goog-api-key": apiKey }, timeoutMs: 20_000 });
    return { ok: true, models: (j.models as { name: string }[]).map((m) => m.name.replace(/^models\//, "")) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
