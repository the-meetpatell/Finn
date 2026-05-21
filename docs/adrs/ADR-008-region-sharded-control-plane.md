# ADR-008 — Region-Sharded Stack with Read-Mostly Global Control Plane

| Field | Value |
|---|---|
| Status | **Superseded (in part) for Phase 1** by [ADR-019](./ADR-019-uae-single-region-phase-1.md). Returns at Rung 5 (geo expansion) per [`docs/finn-roadmap.md`](../finn-roadmap.md). |
| Date | 2026-05-21 |
| Author | Lead Engineer |

> **At Phase 1 Finn runs in exactly one GCP region — UAE.** No region-sharded stack, no cross-region control plane. See [ADR-019](./ADR-019-uae-single-region-phase-1.md) for rationale. The decision below is the **Rung 5 return state** — when we onboard the first non-UAE tenant, the design here applies verbatim.

## Decision

Per-region full stack (all 12 services) deployed independently per active region. A small global control plane in `europe-west1` holds the `Tenant` routing table only — pointing each tenant to its home region. Tenant data is **never** in the control plane and **never** cross-region replicated.

## Why

- **Data residency is a hard requirement** (UAE PDPL, India DPDP, GDPR). Per-region stack is the only architecture that satisfies residency by construction.
- **VPC Service Controls** enforces no egress out of region except to allow-listed providers.
- **Failure isolation.** A region outage affects only that region's tenants.

## Alternatives considered

- **Single region with cross-region replicas.** Violates residency.
- **Multi-master.** Operational complexity disproportionate to benefit for our scale.

## Consequences

- Tenant region is selected at signup, locked after first transaction.
- Cross-region calls blocked at the api-gateway; explicit error.
- Terraform structured as `infra/regions/{region}` with shared modules.
