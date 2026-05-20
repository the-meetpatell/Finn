# ADR-006 — Primary LLM: Claude (Opus 4.7 / Sonnet 4.6 / Haiku 4.5)

| Field | Value |
|---|---|
| Status | Accepted |
| Date | 2026-05-21 |
| Author | Lead Engineer |

## Decision

Claude is the primary LLM provider, accessed via the Anthropic SDK. Model routing:

| Use case | Model |
|---|---|
| CFO orchestrator (the highest-stakes user-facing surface) | Claude Opus 4.7 |
| Specialist sub-agents (Books, Payables, etc.) | Claude Sonnet 4.6 |
| Classification, OCR cleanup, narration | Claude Haiku 4.5 |

Application code never imports `@anthropic-ai/sdk` directly. It calls an internal `LlmClient` interface; the Anthropic implementation is the default; OpenAI is wired as a documented fallback.

## Why

- **Best long-context + tool-use** for agentic workflows of this complexity.
- **Tool-use schema** integrates cleanly with our Zod validators.
- **Prompt caching** at the provider materially reduces per-tenant cost (system prompts + tool schemas cached).
- **Enterprise DPA + zero-retention** path available; banking-grade requirement.

## Alternatives considered

- **OpenAI-first.** Fine model quality; Anthropic edges on long-context agentic reasoning. Both kept available behind the abstraction.
- **Local models.** Operationally heavy at this stage; revisit for jurisdictions that mandate it.

## Consequences

- Prompts versioned in `/prompts/{agent}/{version}/` (no "latest"). Migrations are PRs.
- LLM call records persist `{model, prompt_version, temperature, max_tokens, tool_schema_hash}` for forensic replay.
- Per-tenant LLM spend cap with 60% soft alert / 100% hard freeze.
- Anthropic API endpoint in the VPC-SC egress allow-list.
