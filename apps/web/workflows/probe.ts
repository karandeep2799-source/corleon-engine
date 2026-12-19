export type WorkflowProbeInput = {
  correlationId: string;
  requestedAt: string;
};

export async function workflowRuntimeProbe(input: WorkflowProbeInput) {
  "use workflow";

  console.info("[corleon-workflow] probe started", {
    correlationId: input.correlationId,
  });

  const result = await recordWorkflowProbe(input);

  console.info("[corleon-workflow] probe completed", {
    correlationId: input.correlationId,
  });

  return result;
}

async function recordWorkflowProbe(input: WorkflowProbeInput) {
  "use step";

  console.info("[corleon-workflow] durable step executing", {
    correlationId: input.correlationId,
  });

  return {
    status: "completed" as const,
    correlationId: input.correlationId,
    requestedAt: input.requestedAt,
    completedAt: new Date().toISOString(),
  };
}
