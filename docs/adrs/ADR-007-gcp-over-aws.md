# ADR-007 — Cloud Provider: Google Cloud Platform (GCP) over AWS

| Field | Value |
|---|---|
| Status | Accepted |
| Date | 2026-05-21 |
| Supersedes | Plan v1.0 ADR-007 (which selected AWS) |
| Decided by | Founder (Finanshels) |
| Author | Lead Engineer |

## Context

The Finn architecture & security plan v1.0 selected AWS as the cloud provider. The founder revised this decision on 2026-05-21 and selected GCP instead.

Finn is a multi-tenant, multi-region SaaS handling regulated financial data. Cloud-provider choice affects: data residency story, encryption + key management primitives, identity federation, networking, observability, disaster recovery, and regulatory attestation chain.

## Decision

Use **Google Cloud Platform (GCP)** as the cloud provider for all Finn services and data.

## Service mapping

| Plan § | Concept | AWS (v1.0) | GCP (v1.1) |
|---|---|---|---|
| §3, §4 | Container compute (stateless) | ECS Fargate | **Cloud Run** |
| §3 | Container compute (Temporal workers) | EKS | **GKE Autopilot** |
| §4 | RDBMS (Postgres + RLS) | Aurora PostgreSQL | **AlloyDB for PostgreSQL** (primary); **Cloud SQL for PostgreSQL** (dev/staging fallback) |
| §4 | Cache, locks, ephemeral state | ElastiCache (Redis) | **Memorystore for Redis** |
| §4, §9 | Object storage | S3 (SSE-KMS) | **Cloud Storage** with CMEK |
| §4, §9 | Audit WORM | S3 Object Lock (Compliance mode) | **Cloud Storage Bucket Lock retention policy** (locked, 7-year retention) |
| §4 | Analytics warehouse + cold audit | ClickHouse + Athena | **BigQuery** (single product replaces both) |
| §9 | KMS (general) | AWS KMS CMK | **Cloud KMS CMEK** per tenant |
| §9 | HSM (banking + tax credentials) | AWS CloudHSM | **Cloud HSM** (FIPS 140-2 Level 3 — parity) |
| §9 | General secret storage | AWS Secrets Manager | **Google Secret Manager** + HashiCorp Vault on GKE for banking/tax leases |
| §9 | WAF | AWS WAF | **Cloud Armor** (Cloudflare optional at edge) |
| §3 | CDN | CloudFront | **Cloud CDN** |
| §3 | DNS | Route 53 | **Cloud DNS** |
| §3 | Load balancer | ALB / NLB | **External Application Load Balancer** |
| §3 | Service identity, simple variant | AWS PCA + IAM-anywhere | **GCP Certificate Authority Service (CAS) + Workload Identity Federation** |
| §10 | Audit log SIEM ingest | (S3 → Datadog) | Cloud Audit Logs sink + Pub/Sub → Datadog |
| §12 | CI → cloud auth | GitHub Actions OIDC → AWS | **GitHub Actions OIDC → GCP Workload Identity Federation** |
| §3, §9 | Container registry | ECR | **Artifact Registry** |
| §9 | **Exfiltration boundary** | (network ACLs only) | **VPC Service Controls** (new defense layer this swap unlocks) |
| §4 | IaC | Terraform (AWS provider) | Terraform (Google + Google-beta providers) |

## Region map (current, pending UAE residency resolution)

| Region | GCP region | Status |
|---|---|---|
| UAE | **PENDING DECISION** | GCP has no UAE region. Options: `me-central1` (Doha), `me-central2` (Dammam), `me-west1` (Tel Aviv), or multi-cloud. **Recommendation: `me-central1` (Doha) with consent-based PDPL cross-border framing.** See pending ADR-016. |
| India | `asia-south1` (Mumbai) | Confirmed primary; `asia-south2` (Delhi) for DR |
| EU | `europe-west1` (Belgium) | Confirmed (Phase 4) |
| UK | `europe-west2` (London) | Confirmed (Phase 4) |
| Singapore | `asia-southeast1` (Singapore) | Confirmed (Phase 4) |
| Global control plane (Tenant routing table only) | `europe-west1` | Read-mostly. Holds no tenant data. |

## Trade-offs

### Wins on GCP

- **VPC Service Controls.** Strong data-exfiltration boundary at the network layer; an architectural primitive AWS does not directly offer. Material defense-in-depth for cross-tenant leakage (Risk #2 in plan §15).
- **Cloud Run.** Operationally simpler than ECS Fargate for stateless services; per-request billing; faster cold-start for our service shape.
- **AlloyDB.** Strong Aurora-equivalent for PostgreSQL with columnar analytics on the same engine, removing one piece of cross-store complexity.
- **BigQuery.** Replaces both ClickHouse and Athena from plan v1.0 with a single managed product for analytics and cold audit queries.
- **Workload Identity Federation.** Clean OIDC story for CI ↔ Cloud, with no long-lived service-account JSON keys.
- **Compliance posture.** Google Cloud's SOC 2 Type II, ISO 27001 / 27017 / 27018, and PCI-DSS attestations cover the infrastructure layer; our SOC 2 audit inherits these controls.

### Costs / risks of moving from AWS

- **No UAE region.** Most material gap. PDPL "in-region" framing must be revised. See pending ADR-016.
- **Cloud HSM** is FIPS 140-2 Level 3 (parity with AWS CloudHSM) but with a different operational model (managed key rings vs cluster-style). Operator runbook will differ.
- **Smaller MENA partner ecosystem** for compliance and managed services compared to AWS.
- **Fewer published reference architectures** for financial services on GCP MENA vs AWS — we will write more of our own reference patterns.
- **Some MENA-specific banking providers** publish AWS-tested integration patterns first. Lean Technologies' integration docs reference AWS-hosted callbacks more often than GCP-hosted ones. Verifying their integrations on Cloud Run is an explicit Phase 1 task.

## Implementation impact

- All Phase 0 Terraform modules target GCP from day one. The Google + Google-beta Terraform providers will be the only cloud providers in `infra/`.
- Every Phase 0 service is deployed to Cloud Run (stateless) or GKE Autopilot (Temporal workers). No EC2, no Fargate, no Lambda equivalents.
- HSM-backed banking/tax credential workflow targets Cloud HSM, not AWS CloudHSM.
- CI workflows target GitHub Actions OIDC → GCP Workload Identity Federation. No long-lived JSON service-account keys committed or set as GitHub secrets.
- Per-tenant CMEK key rings are created in Cloud KMS at tenant onboarding.

## Open question created by this ADR

**UAE data residency strategy.** With no UAE GCP region available, options:

- **(A) Use `me-central1` (Doha, Qatar).** Closest GCC region. PDPL framing becomes "in-region equivalent (GCC), explicit consent + cross-border safeguards under PDPL Articles 22–25." **Recommended default.**
- **(B) Use `me-central2` (Dammam, KSA).** Same trade-offs as (A); KSA-specific data sovereignty story.
- **(C) Multi-cloud — keep AWS `me-central-1` (Dubai) for UAE tenants only, GCP everywhere else.** Doubles operational and security-review surface.
- **(D) Defer UAE region selection** until GCP announces UAE. Operate UAE tenants in `me-central1` as interim; migrate later.

A separate ADR (ADR-016) will record the resolution once the founder confirms. Until then, no UAE-specific Terraform modules are written.

## Consequences

- Plan v1.0 → v1.1 with all AWS references updated (see plan Revision History).
- Risk #11 added to plan §15 ("PDPL in-region framing broken by GCP UAE gap").
- ADR-016 placeholder added to plan §16 awaiting resolution.
- No code or infra written until ADR-016 is resolved for any UAE-specific paths. Region-independent Phase 0 work (monorepo, CI, threat models, secret-management policies) is not blocked.
