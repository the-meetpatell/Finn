# ADR-017 — Cloud Tasks at Phase 1, Temporal Deferred to Rung 3

| Field | Value |
|---|---|
| Status | Accepted |
| Date | 2026-05-21 |
| Author | Lead Engineer |
| Supersedes (in part) | [ADR-003](./ADR-003-temporal-agent-workflows.md) for Phase 1 scope only |

## Decision

At Phase 1 (Rung 1, read-only AI CFO), Finn uses **Cloud Tasks + Cloud Scheduler** for async work — connector sync, anomaly recomputation, daily digest generation. **No Temporal cluster, no GKE Autopilot pool.**

Temporal returns at **Rung 3 (e-invoicing)** per [`docs/finn-roadmap.md`](../finn-roadmap.md), when long-running, replayable filing workflows justify the operational overhead.

## Why

- **Phase 1 has zero side-effecting agent workflows.** All LLM tool calls are read-only ([`finn-phase-1-product.md`](../finn-phase-1-product.md) §3). The narrative + tool-call cycle fits inside a single Cloud Run request.
- **Cloud Tasks handles every async pattern Phase 1 needs:** 15-minute connector sync, daily digests, anomaly fan-out, retry-with-backoff. Native GCP, $0 idle, no cluster to operate.
- **Cloud Scheduler covers cron** (per-tenant timezone-aware digest fire-times, connector poll schedules).
- **Temporal's killer features (durable execution, replayable history, idempotency primitives) don't justify their cost until real money or regulated filings are in flight.** Read-only "answer this question" workflows do not need replayable history — they are stateless.
- **Operational simplicity at Phase 1 matters more than future-proofing.** We re-introduce Temporal exactly when we need it, not earlier.

## Alternatives considered

- **Temporal Cloud now (per ADR-003).** Operationally fine, but $200–500/mo idle cost + the SDK surface area for a workflow we don't actually need is YAGNI. Re-add when justified.
- **BullMQ on Memorystore Redis.** Works, but two queue systems if we add Temporal later. Cloud Tasks is the native choice that doesn't compete with Temporal.
- **No async at all (synchronous Cloud Run only).** Insufficient — connector sync alone is ~5–15 s and shouldn't block user requests.

## Consequences

- Workflow primitives live in `services/connectors`, `services/insights`, and `services/cfo-orchestrator` as plain typed functions + Cloud Tasks dispatcher.
- Idempotency is handled at the application layer via Cloud Tasks de-dup names + per-tenant idempotency-key tables (introduced minimally at Rung 2; not needed at Rung 1).
- The Temporal section of [`docs/finn-platform-vision.md`](../finn-platform-vision.md) §3 + §6 stays intact as the return state — at Rung 3 we follow that design verbatim.
- `DEPENDENCIES.md` does **not** include `@temporalio/*` at Phase 1.
