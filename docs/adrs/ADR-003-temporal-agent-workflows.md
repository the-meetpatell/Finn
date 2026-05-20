# ADR-003 — Temporal for Agent Workflows

| Field | Value |
|---|---|
| Status | Accepted |
| Date | 2026-05-21 |
| Author | Lead Engineer |

## Decision

All agent workflows (Books, Receivables, Payables, Treasury, Tax, Cost, CFO) are Temporal workflows. LLM calls and tool calls are Temporal activities. Tool calls produce side effects; activities are retryable, cancellable, time-boundable, and persisted in workflow history.

Hosting: Temporal Cloud through Phase 2 (operational simplicity); revisit self-hosting on GKE before Phase 3 if cost/control demands it.

## Why

- **Durable execution.** A worker crash mid-payment does not lose state; the workflow replays from history.
- **Idempotency primitives.** Workflow IDs are deterministic; activity idempotency keys are first-class.
- **Auditability.** Workflow history is the canonical record of "what the agent did and in what order". Mirrors into the audit log.
- **Cancellation + timeouts.** Long-running flows (waiting for approval) are natural fits.
- **Replayable.** Bugs in tool implementations can be tested by replaying history with the fixed code.

## Alternatives considered

- **BullMQ + custom orchestration.** Lacks durability + replay; we would rebuild Temporal's primitives.
- **Inngest.** Smaller community, fewer SDKs, less proven at financial scale.
- **Restate.** Promising but young; not battle-tested in regulated finance contexts.

## Consequences

- Worker pool deployed to GKE Autopilot (see ADR-007 / plan §3).
- TS SDKs: `@temporalio/client`, `@temporalio/worker`, `@temporalio/workflow`. Approval needed in `DEPENDENCIES.md`.
- All side-effecting tool calls implemented as activities with idempotency keys.
