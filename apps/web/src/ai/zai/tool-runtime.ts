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

/**
 * Executes only registered server-side handlers. Model output is treated as
 * untrusted input; schemas/scopes/approval are rechecked before every dispatch.
 */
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
      choices?: Array<{ message?: ZaiMessage; finish_reason?: string }>;
    };
    const assistantMessage = payload.choices?.[0]?.message;
    if (!assistantMessage) throw new Error("Z.ai returned no assistant message");
    messages.push(assistantMessage);

    const calls = assistantMessage.tool_calls ?? [];
    if (calls.length === 0) return { messages, rounds: round };

    if (round === maxRounds) {
      throw new Error("GLM tool-call round limit exceeded");
    }

    for (const call of calls) {
      const handler = handlerMap.get(call.function.name);
      const authorization = authorizeToolExecution(
        call.function.name,
        registry,
        options.authorization,
      );
      if (!handler || !authorization.allowed) {
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: JSON.stringify({
            error: authorization.reason ?? "Tool handler is not registered",
            requiresApproval: authorization.requiresApproval,
          }),
        });
        continue;
      }

      let result: unknown;
      try {
        const parsed: unknown = JSON.parse(call.function.arguments);
        const validated = handler.validate(parsed);
        result = await handler.execute(validated, { signal: options.signal });
      } catch (error) {
        result = {
          error: error instanceof Error ? error.message : "Tool execution failed",
        };
      }
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: JSON.stringify(result),
      });
    }
  }

  throw new Error("GLM tool-call loop terminated unexpectedly");
}
