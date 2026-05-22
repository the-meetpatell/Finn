# ADR-016 — UAE Region Selection on GCP (PENDING)

| Field | Value |
|---|---|
| Status | **Accepted** |
| Date | 2026-05-21 |
| Author | Lead Engineer |
| Depends on | ADR-007 (GCP cloud provider) |
| Blocks | UAE-specific Terraform modules; UAE customer onboarding |

## Context

GCP has no UAE region. The closest options are `me-central1` (Doha, Qatar), `me-central2` (Dammam, KSA), and `me-west1` (Tel Aviv). Plan v1.0 assumed AWS `me-central-1` (Dubai); the GCP swap (ADR-007) invalidated that assumption.

## Options

| Option | Region | PDPL framing | Operational impact |
|---|---|---|---|
| **A** (recommended) | `me-central1` (Doha, Qatar) | "In-region equivalent (GCC); explicit consent + cross-border safeguards under PDPL Articles 22–25" | Single-cloud; lowest complexity |
| **B** | `me-central2` (Dammam, KSA) | Same as A; KSA framing | Single-cloud; lowest complexity |
| **C** | Multi-cloud: AWS `me-central-1` for UAE tenants only, GCP elsewhere | Strict in-region (UAE) | Highest operational + security-review cost |
| **D** | Defer; build region-independent foundations now, decide before any UAE tenant onboards | TBD | Zero impact on Phase 0 work; small risk for Phase 1 timeline |

## What is blocked while this is PENDING

- UAE-specific Terraform module (`infra/regions/uae/`).
- UAE tenant onboarding flow defaults.
- Customer-facing privacy policy / DPA language for UAE.

## What is NOT blocked

- All other Phase 0 work: monorepo, CI, ADRs, threat models, all four foundation services (`identity`, `policy-engine`, `audit`, `ledger`), shared packages, adversarial tests.

## Default for placeholder docs

Where a default is needed before resolution, the privacy policy and DPA template use Option A language (Doha, consent-based cross-border PDPL framing). This default is replaced wholesale when the founder confirms.

## Decision

**Option A — `me-central1` (Doha, Qatar).** Accepted 2026-05-22.

Rationale: lowest operational complexity, single-cloud GCP, GCC in-region equivalent acceptable under PDPL Articles 22–25 with explicit consent + cross-border safeguards already in the privacy policy template. Implemented by `docs/superpowers/plans/2026-05-22-rung-0-gcp-foundations.md` and recorded operationally in ADR-022 once the first `terraform apply` lands.
