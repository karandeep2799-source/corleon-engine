import type { ZaiFunctionTool } from "./types";

export type ToolRisk = "read" | "write" | "financial" | "destructive" | "external";
export interface CorleonToolDefinition {
  tool: ZaiFunctionTool;
  risk: ToolRisk;
  requiredScopes: string[];
  enabled: boolean;
}

export interface ToolAuthorization {
  grantedScopes: string[];
  approvedToolCalls?: string[];
  allowExternalData?: boolean;
}

/** Converts the server-owned registry to the function schema exposed to GLM. */
export function getAvailableTools(
  registry: CorleonToolDefinition[],
  auth: ToolAuthorization,
): ZaiFunctionTool[] {
  return registry
    .filter((entry) => entry.enabled)
    .filter((entry) => entry.requiredScopes.every((scope) => auth.grantedScopes.includes(scope)))
    .filter((entry) => entry.risk !== "external" || auth.allowExternalData === true)
    .map((entry) => entry.tool);
}

/** Must be called again immediately before executing a returned tool call. */
export function authorizeToolExecution(
  name: string,
  registry: CorleonToolDefinition[],
  auth: ToolAuthorization,
): { allowed: boolean; requiresApproval: boolean; reason?: string } {
  const entry = registry.find((item) => item.tool.function.name === name && item.enabled);
  if (!entry) return { allowed: false, requiresApproval: false, reason: "Tool is not registered or enabled" };
  if (!entry.requiredScopes.every((scope) => auth.grantedScopes.includes(scope))) {
    return { allowed: false, requiresApproval: false, reason: "Required scope is missing" };
  }
  if (entry.risk === "external" && auth.allowExternalData !== true) {
    return { allowed: false, requiresApproval: false, reason: "External data access is disabled" };
  }
  const requiresApproval = ["write", "financial", "destructive"].includes(entry.risk);
  if (requiresApproval && !auth.approvedToolCalls?.includes(name)) {
    return { allowed: false, requiresApproval: true, reason: "Explicit approval is required" };
  }
  return { allowed: true, requiresApproval };
}
