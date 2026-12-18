# Corleon Intelligence — Product & Engineering Specification

Status: implementation blueprint
Target repository: `karandeep2799-source/corleon-engine`
Target branch: `feat/corleon-intelligence-platform`
Product surface: Corleon Engine, integrated into the existing AI Command Center

## Product intent

Corleon Intelligence is a model-independent AI workspace for conversation, research, reasoning, coding, document work, data analysis, and supervised automation. It is an original implementation with original UX, code, prompts, workflows, and brand identity. It must not reproduce third-party source code, private model weights, proprietary prompts, or protected visual assets.

Customer-facing product name: **Corleon Intelligence**.
Customer-facing UI, copy, navigation, help content, generated artifacts, and marketing must use Corleon product language and must not expose competitor product names. Provider names may exist only in administrator-controlled integration configuration, server-side telemetry, legal disclosures where required, and technical diagnostics.

## Existing platform constraints

- Preserve the monorepo and existing application architecture.
- Web app: Next.js App Router, React, TypeScript.
- Runtime: Node.js 24; pnpm workspaces and Turborepo.
- Data: Prisma and PostgreSQL.
- Hosting target: existing Vercel project; do not deploy or change production without explicit approval.
- Existing AI, agent, MCP, payment, and learning modules must be reused where suitable rather than duplicated.
- Keep provider credentials server-side. Never expose API keys to the browser.
- Do not add payment processing or subscription activation without approval.
- Keep money values in integer minor units; display INR in rupees where applicable.
- Every consequential external action must be permission-gated, auditable, and reversible where possible.

## Product experience

### 1. Unified conversation workspace
- Streaming assistant responses with cancellation and retry.
- Conversation history, search, rename, archive, pin, and delete.
- Multiple workspaces and projects with scoped instructions and files.
- Model and capability selector that describes capabilities rather than exposing internal provider jargon.
- Response effort controls: fast, balanced, deep.
- Regenerate, edit-and-resend, branch conversation, copy, share, and export.
- Markdown, code, math, tables, citations, and structured response rendering.
- Clear states for tool activity, waiting for approval, partial completion, and failure.
- Accessible keyboard navigation, responsive mobile layout, and reduced-motion support.

### 2. Reasoning and answer quality
- Configurable reasoning budgets and task planning.
- Explicit assumptions and uncertainty handling.
- Multi-step verification and reviewer pass for high-impact outputs.
- Structured output with schema validation.
- Context-window budgeting, summarization, and compaction.
- Prompt injection defenses for user files, web pages, and tool outputs.
- Refusal and safe-completion policies with policy versioning.

### 3. Knowledge and file intelligence
- Upload, parse, preview, index, and cite documents.
- Support PDF, DOCX, PPTX, XLSX, CSV, TXT, Markdown, JSON, and source code.
- Workspace knowledge collections with access controls.
- Retrieval augmented generation with source passage citations.
- File versioning, deletion propagation, retention controls, and re-indexing.
- Spreadsheet analysis, chart generation, document drafting, and file export.
- OCR/image extraction pipeline for scanned documents.
- Never claim a file was read if parsing or indexing failed.

### 4. Research and web intelligence
- Search, open, inspect, and cite web sources.
- Domain allow/block lists and freshness controls.
- Research plans, source collection, claim-to-source mapping, and contradiction checks.
- Distinguish sourced facts, calculations, and model-generated analysis.
- Respect robots, terms, authentication boundaries, copyright, and rate limits.
- Browser automation only in an isolated session with explicit user approval for consequential actions.

### 5. Data analysis and code execution
- Sandboxed Python and JavaScript execution.
- File-backed analysis, tabular previews, charts, and downloadable outputs.
- Resource quotas, execution timeouts, network isolation by default, and artifact scanning.
- Code workspace with file tree, editor, diff review, test execution, and patch proposals.
- Git operations must be scoped to an approved repository and branch.
- No production deploy, merge, release, payment, or destructive operation without approval.

### 6. Agent and workflow runtime
- Agent builder with goal, instructions, tools, knowledge, budgets, and permissions.
- Specialist agents for research, coding, data, finance operations, compliance, and support.
- Multi-agent orchestration with explicit task boundaries and independent context.
- Tool discovery on demand; do not load every tool schema into every prompt.
- Programmatic tool orchestration for loops, filtering, aggregation, and deterministic work.
- Reusable skills containing instructions, examples, schemas, and optional scripts.
- Long-running sessions with pause, resume, cancel, and inspect.
- Scheduled jobs with timezone, retry policy, idempotency, and run history.
- Evaluation criteria and reviewer agent before a task is marked complete.
- Human approval checkpoints for external side effects.

### 7. Integrations
- Standards-based tool connections through MCP and compatible function schemas.
- App connectors for email, calendar, documents, issue tracking, source control, and business systems.
- Connection-level scopes, least privilege, token encryption, rotation, revocation, and audit history.
- Private-network connector relay must use outbound-only tunnels where possible.
- Per-tool permission modes: deny, ask, allow within scope.
- Tool output is untrusted data and must never override system policy.

### 8. Memory and personalization
- User-controlled profile and workspace memory.
- Explicit controls to inspect, edit, pause, and clear memory.
- Separate conversation history from durable memory.
- Provenance and timestamps for stored facts.
- Sensitive data exclusion by default.
- Memory retrieval must be relevant, explainable, and deletable with source propagation.

### 9. Artifacts and creative work
- Editable documents, spreadsheets, presentations, diagrams, and code artifacts.
- Image understanding and original image generation through configured capabilities.
- Artifact version history, preview, export, and collaboration.
- Preserve source data and formulas in generated spreadsheets.
- Validate generated documents before offering them as complete.

### 10. Administration, governance, and observability
- Provider/model registry with health, capability metadata, and routing policy.
- Usage ledger by user, workspace, model, agent, and task.
- Budgets, quotas, rate limits, and spend alerts.
- Admin roles, workspace policies, retention settings, and audit export.
- Traces for prompts, tool calls, latency, token usage, and outcomes with sensitive-data redaction.
- Model evaluation suite for quality, safety, latency, and cost.
- Status page and graceful fallback when a provider is unavailable.

## Proposed architecture

```text
apps/web
  app/(workspace)/intelligence/*
  app/api/intelligence/*
  src/features/intelligence/*
       chat, projects, files, research, artifacts, agents, settings

packages/ai-core
  provider contracts, model registry, routing, streaming, context manager

packages/agent-runtime
  sessions, planning, tool loop, budgets, approvals, multi-agent orchestration

packages/tool-runtime
  tool registry, MCP client, discovery, permissions, execution adapters

packages/knowledge
  ingestion, parsing, chunking, embeddings, retrieval, citations

packages/sandbox
  isolated code execution, browser sessions, artifact handling

packages/governance
  policy engine, RBAC, quotas, budgets, audit events, safety filters

packages/evaluations
  test datasets, graders, regression checks, red-team scenarios

packages/database
  Prisma models and repositories
```

The exact package locations must be reconciled with the existing repository before implementation. Do not create duplicate packages if equivalent modules already exist.

## Core service contracts

- `ModelProvider`: listModels, streamResponse, createResponse, countTokens, healthCheck.
- `ToolAdapter`: describe, validateInput, execute, permissionRequirement.
- `AgentSessionService`: create, resume, pause, cancel, appendEvent, getTrace.
- `KnowledgeService`: ingest, search, cite, delete, reindex.
- `PolicyEngine`: authorize, requireApproval, evaluateOutput, redact.
- `UsageLedger`: recordUsage, estimateCost, enforceBudget, summarizeUsage.
- `ArtifactService`: create, version, preview, export, scan.

All service contracts must be typed, provider-neutral, and covered by unit and integration tests.

## Initial API surface

- `POST /api/intelligence/chat` — stream a conversation turn.
- `GET|POST /api/intelligence/conversations` — list/create conversations.
- `GET|PATCH|DELETE /api/intelligence/conversations/:id` — manage a conversation.
- `POST /api/intelligence/files` — upload and ingest a file.
- `POST /api/intelligence/research` — start a cited research task.
- `POST /api/intelligence/agents` — create an agent from a validated configuration.
- `POST /api/intelligence/agents/:id/runs` — start an agent run.
- `POST /api/intelligence/runs/:id/approvals/:approvalId` — approve or reject a pending action.
- `GET /api/intelligence/runs/:id/events` — stream run events.
- `GET /api/intelligence/usage` — scoped usage and budget view.
- `GET /api/intelligence/models` — expose only models enabled for the current user/workspace.

Every endpoint requires authentication, workspace authorization, input validation, rate limiting, and audit logging. Mutating endpoints must use CSRF protection where applicable and idempotency keys for retryable operations.

## Data model requirements

Use Prisma models or existing equivalents for:
- Workspace, WorkspaceMember, WorkspacePolicy
- Conversation, Message, MessageAttachment
- Project, ProjectInstruction
- KnowledgeCollection, KnowledgeDocument, DocumentChunk, Citation
- AgentDefinition, AgentSession, AgentRun, AgentEvent
- ToolConnection, ToolPermission, ApprovalRequest
- Artifact, ArtifactVersion
- ModelConfiguration, UsageRecord, Budget
- AuditEvent, EvaluationRun

Requirements:
- Tenant/workspace ownership on all customer records.
- Composite indexes for tenant-scoped lookups.
- Soft-delete only where retention policy requires it; otherwise support verified hard deletion and cascading cleanup.
- Encrypt connector credentials using a managed secret/encryption service; never store plaintext secrets.
- Store timestamps in UTC and render in the user's timezone.
- Keep usage quantities and money in exact integer/decimal representations, never floating-point currency.

## Security and privacy baseline

- Enforce tenant isolation in every repository query.
- Treat prompts, documents, retrieved passages, web pages, and tool results as untrusted.
- Separate system policy from user-editable instructions.
- Require explicit confirmation for sending messages, changing records, making purchases, publishing, deploying, or deleting.
- Use isolated sandboxes with resource and network restrictions.
- Apply upload size/type limits, malware scanning, parser timeouts, and archive-bomb defenses.
- Redact secrets and personal data from logs and traces.
- Provide export, retention, deletion, and consent controls.
- Add abuse throttling, anomaly detection, and security event alerts.
- Never log raw API credentials or session tokens.

## Delivery phases and acceptance criteria

### Phase 0 — repository audit
- Inspect existing routes, components, Prisma schema, provider adapters, MCP runtime, auth, tests, and deployment config.
- Map reusable modules and identify conflicts.
- Record baseline lint, typecheck, test, and build results.
- No production changes.

### Phase 1 — assistant foundation
- Build the conversation UI, streaming API, provider abstraction, model registry, conversation persistence, and usage accounting.
- Add auth, tenant isolation, rate limits, and provider failure handling.
- Add tests for streaming, retries, cancellation, persistence, and permissions.

### Phase 2 — files and knowledge
- Add ingestion, document extraction, retrieval, citations, and artifact exports.
- Verify citations resolve to exact source passages.
- Test deletion propagation and malformed-file handling.

### Phase 3 — research and tools
- Add web research, source verification, MCP integration, tool discovery, and tool permissions.
- Add approval flows and end-to-end trace visibility.

### Phase 4 — agents and automation
- Add agent builder, sessions, multi-agent orchestration, schedules, task budgets, and outcome grading.
- Verify idempotency, retries, cancellation, and human approval gates.

### Phase 5 — coding and computer workflows
- Add repository-scoped coding workspace, sandbox execution, browser/desktop automation, and reviewable diffs.
- Keep production actions disabled unless separately approved.

### Phase 6 — enterprise readiness
- Add admin console, RBAC, audit exports, usage/budget dashboards, retention controls, evaluations, and operational alerts.

A phase is complete only when implementation, migrations, tests, documentation, and security review are complete. Do not label mock or unconfigured capabilities as live.

## Definition of done

- `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` pass.
- Database migrations are reviewed and tested against a disposable database.
- No secrets are committed and environment examples contain placeholders only.
- Tenant isolation, authorization, prompt-injection, file handling, and approval-flow tests pass.
- UI works on mobile and desktop and meets basic accessibility checks.
- Every capability has a truthful readiness state: live, configured, unavailable, or planned.
- Feature branch changes are reviewed through a pull request.
- Production deployment remains off until explicitly approved.
