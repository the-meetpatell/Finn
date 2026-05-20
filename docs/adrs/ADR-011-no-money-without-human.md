# ADR-011 — No Agent Moves Money Without Human Approval (Default-Deny)

| Field | Value |
|---|---|
| Status | Accepted |
| Date | 2026-05-21 |
| Author | Lead Engineer |

## Decision

No agent (including the CFO orchestrator) may execute a money-moving action — outbound payment, treasury sweep, vendor-bank-details change, tax filing submission, payroll release — without:

1. A typed, schema-validated tool-call intent.
2. A policy-engine decision of `allow` or `require_*_approval`.
3. For any non-trivial action: explicit human approval, recorded as an `Approval` entity and an `AuditEvent`.
4. For payments above tenant threshold or vendor-bank changes: **dual-control** (two distinct human approvers).
5. For tax submissions: approval **plus** step-up auth on the submitting user.

This is **default-deny at the platform floor**. Tenants can tighten (more approvers, lower thresholds) but cannot loosen below this.

## Why

The downside risk of an autonomous false-positive money movement is unbounded. This rule is the single most important safety property of the entire system.

## Consequences

- Phase 0 deliverables include the `policy-engine` service and approval primitives, *before* any banking integration.
- The CI gate `policy-engine` adversarial test must demonstrate that bypass attempts fail. See `tests/adversarial/`.
