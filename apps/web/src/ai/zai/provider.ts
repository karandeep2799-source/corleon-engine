import type { ZaiChatRequest, ZaiProviderConfig } from "./types";

const DEFAULT_BASE_URL = "https://api.z.ai/api/paas/v4";
const ALLOWED_MODELS = new Set([
  "glm-5.3-flash",
  "glm-5.3-flashx",
  "glm-5.3-flashx-legal",
]);

export class ZaiProviderError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly retryable: boolean,
  ) {
    super(message);
    this.name = "ZaiProviderError";
  }
}

export class ZaiProvider {
  private readonly apiKey: string;
  private readonly baseURL: string;
  private readonly timeoutMs: number;
  private readonly defaultModel: NonNullable<ZaiProviderConfig["model"]>;

  constructor(config: ZaiProviderConfig) {
    if (!config.apiKey?.trim()) throw new Error("Z.ai API key is required");
    this.apiKey = config.apiKey;
    this.baseURL = (config.baseURL || DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.timeoutMs = config.timeoutMs ?? 90_000;
    this.defaultModel = config.model ?? "glm-5.3-flash";
  }

  async chat(input: ZaiChatRequest, signal?: AbortSignal): Promise<Response> {
    const model = input.model ?? this.defaultModel;
    if (!ALLOWED_MODELS.has(model)) throw new Error("Unsupported Z.ai model");
    if (!Array.isArray(input.messages) || input.messages.length === 0) {
      throw new Error("At least one message is required");
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
    const abort = () => controller.abort();
    signal?.addEventListener("abort", abort, { once: true });

    try {
      const response = await fetch(`${this.baseURL}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
          Accept: input.stream ? "text/event-stream" : "application/json",
        },
        body: JSON.stringify({
          temperature: 1,
          top_p: 0.95,
          thinking: { type: "enabled", clear_thinking: false },
          ...input,
          model,
        }),
        signal: controller.signal,
        cache: "no-store",
      });

      if (!response.ok) {
        const body = await response.text().catch(() => "");
        throw new ZaiProviderError(
          `Z.ai request failed (${response.status}): ${body.slice(0, 1200)}`,
          response.status,
          response.status === 408 || response.status === 429 || response.status >= 500,
        );
      }
      return response;
    } catch (error) {
      if (error instanceof ZaiProviderError) throw error;
      if (controller.signal.aborted) {
        throw new ZaiProviderError("Z.ai request timed out or was cancelled", 408, true);
      }
      throw new ZaiProviderError(
        error instanceof Error ? error.message : "Unknown Z.ai provider error",
        500,
        true,
      );
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener("abort", abort);
    }
  }

  async health(): Promise<{ ok: boolean; model: string }> {
    const response = await this.chat({
      model: this.defaultModel,
      messages: [{ role: "user", content: "Reply with OK." }],
      max_tokens: 8,
    });
    await response.body?.cancel();
    return { ok: true, model: this.defaultModel };
  }
}
