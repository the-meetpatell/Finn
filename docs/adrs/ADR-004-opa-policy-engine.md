# ADR-004 — Policy Engine: Open Policy Agent (OPA / Rego)

| Field | Value |
|---|---|
| Status | Accepted |
| Date | 2026-05-21 |
| Author | Lead Engineer |

## Decision

A central policy engine, implemented as an OPA sidecar or in-process library, gates every side-effecting tool call from every agent. Policies are written in Rego, packaged as signed bundles, and distributed from Cloud Storage with signature verification at load time.

## Why

- **Decisions are owned by policy code, not by the LLM prompt.** Defense against prompt injection (plan §6, §9, OWASP LLM01 & LLM08).
- **Declarative + auditable.** Rego decisions are explainable; OPA emits decision logs with input + output for every call.
- **Deny-by-default.** Floor policy enforced by the platform; tenants tighten but cannot loosen below it.
- **Hot-loadable bundles.** Policy updates do not require service redeploys.

## Policy decision contract

Every tool call passes input through `policy-engine.decide({tenant, actor, action, resource, context})` and trusts only the result: `allow | require_approval | require_dual_approval | deny`, plus required approver role and TTL.

## Alternatives considered

- **Application-coded policy.** Drift across services; hard to audit; impossible to satisfy SOC 2 separation of policy from code.
- **AWS Cedar.** GCP-side equivalent absent; Cedar is AWS-aligned.
- **Custom rules engine.** Reinventing OPA.

## Consequences

- Bundle signing key in Cloud KMS (HSM-backed).
- `decide` p95 < 50ms SLO (plan §10).
- Adversarial tests for policy bypass (see `tests/adversarial/`).
