# Corleon AI Studio — BOL7 capability map

This document records the public BOL7 feature inventory used to guide Corleon's native implementation. It is a capability reference, not a claim of affiliation, source-code reuse, or access to BOL7's private APIs.

## Product surface

- **Creative Studio:** image, video, voice, music generators; reference assets; presets; asset filters and saved views.
- **Multi-AI Chat:** Ask/compare mode, agent mode, web search/fetch, document and image analysis, skills, projects, spreadsheet and presentation deliverables, code sandbox.
- **Agent Studio:** agent instructions, model selection, memory, tool bindings, guardrails, human approval and execution traces.
- **Workflow Studio:** visual agent flows, keyword-triggered conversational forms, voice IVR, branching, HTTP requests, MCP tools and simulators.
- **Knowledge Hub:** document and website ingestion, retrieval, collections, synchronization and grounded agent context.
- **Campaign Studio:** omnichannel campaign planning, email, SMS, RCS, WhatsApp, drip journeys, templates, senders, scheduling and reporting.
- **AI Blaster:** Android device registration, device API keys, SMS/RCS projects, templates, campaigns, delivery and spend reporting.
- **Social Blaster:** device registration, campaign planning, A/B variants, scheduling, platform/action filters and completion analytics.
- **Asset Vault:** imported/generated assets, owner/status/type/model filters, saved views, and rights/version metadata.
- **Inbox:** omnichannel conversation list, message thread, contact profile, assignments, filters and handoff.
- **Contacts:** CSV import/mapping, custom fields, channel consent, duplicate checks and suppressions.
- **Audience Hub:** B2B/B2C search, filters and CSV/XLSX export; third-party results remain distinct from first-party CRM data.
- **Calendar:** personal/team booking links, availability, buffers, approvals and connected calendar support.
- **CDP:** unified profiles, connected customer events, segmentation and audience export.
- **Drip Campaigns:** multi-step WhatsApp, Email, SMS, RCS and Voice journeys with timing and quiet-hour controls.
- **Channels & Connections:** WhatsApp, SMS, Email, RCS, Messenger, Instagram, Telegram and Webchat setup, senders, templates and health.
- **Influencer Marketing:** creator tasks, targeting, rewards, proof review, referrals and payout requests.
- **Smart CRM:** company/employee records, attendance, leave, payroll reporting and work tasks.
- **Survey Forms:** agent scripts, BANT, CSAT/NPS, QA, verification and conditional forms.
- **Mobile Call Centre:** supported Android SIM, SIP/PBX and cloud VoIP calling, agent/lead management and reporting.
- **Billing:** plans, prepaid wallet/credits, usage/cost, price book, invoices and payment gateways.
- **Domains:** DNS verification, email tracking, short links, preference center and webchat origins.
- **Support & Help:** knowledge search, help articles, support tickets and feedback.
- **User Roles:** membership, role and permission management, MFA/device visibility and bulk import.
- **Integrations:** model providers, MCP, APIs, webhooks, channels, storage and usage governance.

Corleon also separates several cross-cutting capabilities into dedicated workspaces: Agent Studio, Workflow Studio, Knowledge Hub and Asset Vault. These are Corleon architecture extensions rather than additional BOL7 modules.

## Implementation status

| Capability | Current implementation | Remaining production dependency |
| --- | --- | --- |
| Unified AI Studio route | Implemented at \`/ai-studio\` | Add workspace navigation/permissions |
| 22-module BOL7 directory | Implemented in the Studio navigation and capability map | Individual module workflows and integrations |
| Provider capability endpoint | Implemented; reports presence only | Verify each provider entitlement and API |
| OpenAI image generation | Server-side adapter implemented | \`OPENAI_API_KEY\`, \`CORLEON_AI_ACCESS_TOKEN\`; provider billing |
| Video generation | Catalogued, not connected | Provider-specific adapter and credentials |
| Voice generation/dubbing | Catalogued, not connected | Provider-specific adapter, voice rights and consent |
| Music generation | Catalogued, not connected | Authorized provider API and commercial-use terms |
| Multi-AI Chat | Existing Corleon chat route linked | Additional provider/model adapters and tool loop |
| Agent/Workflow builders | Capability map and UI surface | Persisted graph schema, execution engine, sandbox, audit trail |
| Knowledge Hub | Capability map and UI surface | Object storage, ingestion workers, embeddings and vector retrieval |
| Campaign/Omnichannel | Capability map and UI surface | Approved channel providers, templates, consent and delivery webhooks |
| AI/Social Blaster | Capability map and UI surface | Device agent, platform-compliant APIs and delivery telemetry |
| Asset Vault | Capability map and UI surface | Durable object storage, metadata database, access control and retention |

## Security and release rules

- Provider credentials stay server-side. Never expose API keys in browser payloads or logs.
- The image endpoint requires the existing Corleon AI access token and validates prompt size, media type and allowed output settings. It currently uses a per-instance in-memory rate limit; add a shared Redis/Upstash limiter before broad multi-instance public use.
- Unimplemented provider adapters return explicit errors; the application must not fabricate generation results.
- Voice cloning requires explicit rights and consent. Music and generated media require a license review before commercial use.
- Messaging, campaign dispatch, social engagement, paid provider calls and production publishing remain gated by real credentials and explicit approval.
- Keep financial execution, campaign sending and social actions disabled by default.
- Durable media storage must use configured object storage; browser-only previews are not treated as saved assets.

## Environment variables

Existing:
- \`CORLEON_AI_ACCESS_TOKEN\`
- \`OPENAI_API_KEY\`

Optional integration configuration (presence is reported only; an adapter must still be implemented and tested):
- \`OPENAI_IMAGE_MODEL\`
- \`BFL_API_KEY\`
- \`RECRAFT_API_KEY\`
- \`DASHSCOPE_API_KEY\`
- \`KLING_API_KEY\`
- \`GOOGLE_GENERATIVE_AI_API_KEY\`
- \`ELEVENLABS_API_KEY\`
- \`MINIMAX_API_KEY\`
- \`SUNO_API_KEY\`
- \`CORLEON_ASSET_STORAGE_BUCKET\`
- \`CORLEON_ASSET_STORAGE_ENDPOINT\`
- \`CORLEON_ASSET_STORAGE_ACCESS_KEY\`
- \`CORLEON_ASSET_STORAGE_SECRET_KEY\`

## Reference pages

- https://www.bol7.com/features/ai-studio
- https://www.bol7.com/features/multi-ai-chat
- https://www.bol7.com/features/bot-flows
- https://www.bol7.com/features/omni
- https://www.bol7.com/features/ai-blaster
- https://www.bol7.com/features/social-blaster
