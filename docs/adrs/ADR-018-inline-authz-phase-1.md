# ADR-018 — Inline TS Authorization at Phase 1, OPA Deferred to Rung 3

| Field | Value |
|---|---|
| Status | Accepted |
| Date | 2026-05-21 |
| Author | Lead Engineer |
| Supersedes (in part) | [ADR-004](./ADR-004-opa-policy-engine.md) for Phase 1 scope only |

## Decision

At Phase 1, authorization is **a typed TypeScript module** (`packages/authz` or inline in `api-gateway` + `cfo-orchestrator`). It evaluates `(tenant, actor, action, resource) → decision` for the small set of Phase 1 actions (all read). **No OPA, no Rego bundles, no policy-engine service, no bundle signing.**

OPA returns at **Rung 3 (e-invoicing)** when jurisdictional filing rules multiply and benefit from a declarative, hot-loadable rules language.

## Why

- **The Phase 1 action surface is tiny and entirely read-side** ([`finn-phase-1-product.md`](../finn-phase-1-product.md) §3). 10 LLM tools, all read; ~20 HTTP routes. RBAC (Owner/Admin/Member/Viewer) plus tenant scoping covers all of it.
- **RLS at the DB layer is the real boundary.** OPA's value is per-action declarative rules; at Phase 1 those rules are "is the actor in this tenant, do they have a role that permits this read." That's 30 lines of TS, not a 200-line Rego bundle + a sidecar.
- **No money actions, no filings, no approval workflows at Phase 1.** OPA's killer features (dynamic spending limits, dual-approval thresholds, anomaly-driven elevation, off-hours holds) are all dormant. Re-introduce them with the actions that need them.
- **Inline TS is faster to reason about and faster to test.** Same source language as the rest of the app; no learning curve; same Zod schemas for the input shape.
- **OPA bundle infrastructure is non-trivial** (signature verification, hot reload, bundle hosting, Cloud Storage versioning, decision-log streaming, sidecar deployment). All of it carries cost that doesn't pay back at Phase 1.

## Alternatives considered

- **OPA from day 1 (per ADR-004).** Over-engineered for the Phase 1 surface. Re-add at Rung 3.
- **Cedar (AWS).** Same rationale as OPA — too heavy for Phase 1 surface.
- **Per-route ad-hoc checks.** Rejected — that's the *anti*-pattern. Even the inline TS module is a single decision function called from middleware; not per-route auth.

## Consequences

- `packages/authz` (or equivalent module) is the canonical decision call: `authz.decide({tenant, actor, action, resource}) → {decision, reasons}`.
- All routes / tool dispatchers call it; none implements their own check.
- Decisions are logged via the existing `audit` service (every decision, input + output, just like OPA would).
- At Rung 3, the same `authz.decide(...)` signature is replaced by an OPA-backed implementation — the call site doesn't change. Rego bundles ship per the OPA design in [`docs/finn-platform-vision.md`](../finn-platform-vision.md) §6.
- `DEPENDENCIES.md` does **not** include `@open-policy-agent/*` at Phase 1.
