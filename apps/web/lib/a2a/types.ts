/** A2A Protocol v1.0 Agent Card discovery types. Keep aligned with the upstream schema. */
export type A2AProtocolBinding = "JSONRPC" | "GRPC" | "HTTP+JSON";

export interface A2AAgentInterface {
  url: string;
  protocolBinding: A2AProtocolBinding;
  protocolVersion: string;
}

export interface A2AAgentSkill {
  id: string;
  name: string;
  description: string;
  tags: string[];
  examples?: string[];
  inputModes?: string[];
  outputModes?: string[];
}

export interface A2AAgentCard {
  name: string;
  description: string;
  supportedInterfaces: A2AAgentInterface[];
  version: string;
  capabilities: {
    streaming: boolean;
    pushNotifications: boolean;
    extendedAgentCard?: boolean;
    extensions?: Array<{ uri: string; description?: string; required?: boolean }>;
  };
  defaultInputModes: string[];
  defaultOutputModes: string[];
  skills: A2AAgentSkill[];
  provider?: { organization: string; url: string };
  documentationUrl?: string;
  iconUrl?: string;
  securitySchemes?: Record<string, unknown>;
  securityRequirements?: Array<Record<string, unknown>>;
  signatures?: Array<Record<string, unknown>>;
}

export class A2ADiscoveryError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
    this.name = "A2ADiscoveryError";
  }
}
