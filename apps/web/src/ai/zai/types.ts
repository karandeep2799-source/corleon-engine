export type ZaiRole = "system" | "developer" | "user" | "assistant" | "tool";

export type ZaiTextPart = { type: "text"; text: string };
export type ZaiImagePart = {
  type: "image_url";
  image_url: { url: string; detail?: "auto" | "low" | "high" };
};
export type ZaiContentPart = ZaiTextPart | ZaiImagePart;

export interface ZaiMessage {
  role: ZaiRole;
  content: string | ZaiContentPart[] | null;
  name?: string;
  tool_call_id?: string;
  tool_calls?: Array<{
    id: string;
    type: "function";
    function: { name: string; arguments: string };
  }>;
}

export interface ZaiFunctionTool {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
    strict?: boolean;
  };
}

export interface ZaiChatRequest {
  model?: "glm-5.3-flash" | "glm-5.3-flashx" | "glm-5.3-flashx-legal";
  messages: ZaiMessage[];
  tools?: ZaiFunctionTool[];
  tool_choice?: "auto" | "none" | "required" | { type: "function"; function: { name: string } };
  temperature?: number;
  top_p?: number;
  max_tokens?: number;
  stream?: boolean;
  stream_options?: { include_usage?: boolean };
  response_format?: { type: "json_object" };
  thinking?: { type: "enabled"; clear_thinking?: boolean };
  reasoning_effort?: "low" | "medium" | "high" | "max";
  metadata?: Record<string, string>;
}

export interface ZaiProviderConfig {
  apiKey: string;
  baseURL?: string;
  model?: ZaiChatRequest["model"];
  timeoutMs?: number;
}
