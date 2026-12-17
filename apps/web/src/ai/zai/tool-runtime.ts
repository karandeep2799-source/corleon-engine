import { authorizeToolExecution, getAvailableTools } from "./tool-policy";
import { ZaiProvider } from "./provider";
import type { CorleonToolDefinition, ToolAuthorization } from "./tool-policy";
import type { ZaiMessage } from "./types";

export interface CorleonToolHandler {
  definition: CorleonToolDefinition;
  validate(input: unknown): unknown;
  execute(input: unknown, context: { signal?: AbortSignal }): Promise<unknown>;
}

export interface ZaiAgentOptions {
  provider: ZaiProvider;
  messages: ZaiMessage[];
  handlers: CorleonToolHandler[];
  authorization: ToolAuthorization;
  maxToolRounds?: number;
  signal?: AbortSignal;
}

/** Executes only registered server-side handlers with per-call authorization. */
export async function runZaiToolLoop(options: ZaiAgentOptions): Promise<{
  messages: ZaiMessage[];
  rounds: number;
}> {
  const messages = [...options.messages];
  const maxRounds = Math.min(Math.max(options.maxToolRounds ?? 6, 1), 12);
  const registry = options.handlers.map((handler) => handler.definition);
  const handlerMap = new Map(options.handlers.map((handler) => [
    handler.definition.tool.function.name,
    handler,
  ]));

  for (let round = 0; round <= maxRounds; round += 1) {
    const response = await options.provider.chat({
      messages,
      tools: getAvailableTools(registry, options.authorization),
      tool_choice: "auto",
      max_tokens: 8192,
    }, options.signal);

    const payload = await response.json() as {
      choices?: Array<{ message?: ZaiMessage }>;
    };
    const assistantMessage = payload.choices?.[0]?.message;
    if (!assistantMessage) throw new Error("Z.ai returned no assistant message");
    messages.push(assistantMessage);

    const calls = assistantMessage.tool_calls ?? [];
    if (calls.length === 0) return { messages, rounds: round };
    if (round === maxRounds) throw new Error("GLM tool-call round limit exceeded");

    for (const call of calls) {
      const handler = handlerMap.get(call.function.name);
      const decision = authorizeToolExecution(call.function.name, registry, options.authorization);
      if (!handler || !decision.allowed) {
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: JSON.stringify({
            error: decision.reason ?? "Tool handler is not registered",
            requiresApproval: decision.requiresApproval,
          }),
        });
        continue;
      }

      let result: unknown;
      try {
        const parsed: unknown = JSON.parse(call.function.arguments);
        result = await handler.execute(handler.validate(parsed), { signal: options.signal });
      } catch (error) {
        result = { error: error instanceof Error ? error.message : "Tool execution failed" };
      }
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: JSON.stringify(result) ?? "null",
      });
    }
  }
  throw new Error("GLM tool-call loop terminated unexpectedly");
}
