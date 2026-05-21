# ADR-019 — UAE Single-Region at Phase 1, Multi-Region Deferred to Rung 5

| Field | Value |
|---|---|
| Status | Accepted |
| Date | 2026-05-21 |
| Author | Lead Engineer |
| Supersedes (in part) | [ADR-008](./ADR-008-region-sharded-control-plane.md) for Phase 1 scope only |

## Decision

At Phase 1, Finn runs in **exactly one GCP region** — UAE (`me-central1` Doha or `me-central2` Dammam, to be finalised in [ADR-016](./ADR-016-uae-region-pending.md) before Rung 1 starts). **No region-sharded control plane. No cross-region replication. No India / EU / UK / SG regions.**

Multi-region returns at **Rung 5 (geo expansion)** per [`docs/finn-roadmap.md`](../finn-roadmap.md), only after UAE is a B+ profitable business with SOC 2 Type II shipped.

## Why

- **Beachhead is UAE SMEs already on Finanshels.** Zero customers outside UAE at Phase 1.
- **A region-sharded control plane is a meaningful operational + audit burden** (Tenant routing table, cross-region DR strategy, residency enforcement at the network layer, per-region VPC-SC perimeters × N). All cost, zero return until we have tenants in multiple regions.
- **PDPL day-one is the only compliance surface at Phase 1** ([`finn-phase-1-product.md`](../finn-phase-1-product.md) §7). India DPDP, GDPR, KSA SAMA, UK FCA, SG PDPA are all dormant until the first non-UAE tenant.
- **Cross-region replication of tenant data violates residency.** v1.1 already specified per-region full stacks with no cross-region tenant data; Phase 1 simply hasn't multiplied yet.
- **Single-region cuts the architecture by half.** No global control plane. No Cloud DNS routing logic. No per-region Terraform module set. One AlloyDB cluster. One Cloud Storage bucket per environment. One VPC-SC perimeter.

## Alternatives considered

- **Multi-region from day one (per ADR-008).** Over-engineered for zero non-UAE tenants. Re-add at Rung 5.
- **Cross-region replica for DR within UAE only.** Tempting, but UAE has only one GCP region today (`me-central1`) or two adjacent (`me-central2` Dammam). DR strategy at Phase 1 = continuous backups + point-in-time recovery in-region; cross-region DR is a Rung 5 problem when GCP UAE regions become a real option matrix.
- **Defer the cloud region choice until the first non-UAE tenant.** Rejected — every tenant needs a home region from day one. ADR-016 picks the UAE region.

## Consequences

- `infra/` Terraform has **one** regional module (UAE), not five.
- No Tenant-routing table. Subdomain → tenant lookup is local to the single regional cluster.
- DR target: same-region continuous backups + PITR. RPO 5 min, RTO 1 h ([`docs/finn-platform-vision.md`](../finn-platform-vision.md) §4).
- VPC-SC: one UAE perimeter; egress allow-list = `api.anthropic.com` + Zoho/Xero/QuickBooks/Lean endpoints.
- The multi-region design in [`docs/finn-platform-vision.md`](../finn-platform-vision.md) §3 + §4 is the verbatim Rung 5 plan.
- India DPDP / GDPR / KSA / UK / SG compliance documentation is parked until Rung 5; not removed from the platform vision doc.
