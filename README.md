# Finn

The autonomous finance operator from Finanshels.

Finn replaces a 3-person finance team for SMEs in UAE, KSA, India, UK, and Singapore. Seven AI agents (Books, Receivables, Payables, Treasury, Tax & Compliance, Cost Intelligence, and a CFO orchestrator) work under a strict policy engine to close books, file taxes, chase invoices, pay vendors, and answer the founder in natural language. No agent moves money or files a return without human approval.

## Status

**Phase 0 — Platform Foundations.** No agents. No banking. No tax. No money movement.

Plan v1.1 accepted by founder on 2026-05-21 with one revision: cloud provider is **Google Cloud Platform (GCP)**, not AWS.

There is no code in this repository yet — only the architecture and the developer log. The next steps are documented in [`DEVLOG.md`](DEVLOG.md) and gated on founder approval for: (a) UAE region selection, (b) GitHub org/repo name, (c) the proposed initial dependency manifest.

## Start here (in order)

1. [`finn-architecture-plan-v1.md`](finn-architecture-plan-v1.md) — canonical architecture & security plan (v1.1). Source of truth for the "why" and the "how". 16 sections plus appendices.
2. [`DEVLOG.md`](DEVLOG.md) — chronological work log. Newest entries at the bottom. Read this to see the current state of work.
3. [`CONTRIBUTING.md`](CONTRIBUTING.md) — non-negotiable developer rules. Read **before** opening any PR.
4. [`DEPENDENCIES.md`](DEPENDENCIES.md) — proposed dependency manifest. Updated whenever new packages are proposed; awaits explicit founder approval before any `pnpm install` runs.
5. [`docs/adrs/`](docs/adrs/) — Architecture Decision Records. One file per material decision.
6. [`docs/threat-models/`](docs/threat-models/) — per-component STRIDE threat models (one per service, written before that service is built).
7. [`docs/runbooks/`](docs/runbooks/) — operational runbooks (added as services come online).
8. [`docs/compliance/`](docs/compliance/) — compliance source citations, SOC 2 mapping, PDPL / DPDP / GDPR notes.

## Hard rules (the non-negotiables)

These apply to every contributor — human or AI — without exception. Full rules in [`CONTRIBUTING.md`](CONTRIBUTING.md).

1. **Plan before you build, secure before you ship, document before you commit.**
2. **No agent moves money without a human-approved policy or per-transaction confirmation.**
3. **No secrets in code, ever.** Pre-commit hooks (gitleaks) block secrets at commit time.
4. **No real banking, tax, or payment APIs in development.** Sandbox endpoints only.
5. **Every dependency is justified and explicitly approved** before install.
6. **Every AI-generated change is human-reviewed.** No auto-commit, no auto-merge.
7. **Every new agent capability gets a STRIDE threat model** before implementation.
8. **Flag uncertainty.** Never fabricate banking, tax, or compliance rules.

## Architecture (one-line)

TypeScript monorepo on GCP. Cloud Run for stateless services; GKE Autopilot for Temporal workers. AlloyDB for PostgreSQL with row-level security. OPA policy engine. Hash-chained audit log mirrored to Cloud Storage Bucket Lock. Claude (Opus 4.7 / Sonnet 4.6 / Haiku 4.5) as the LLM, with provider abstraction. WorkOS for auth + MFA. Next.js 16 App Router (Server Components only) for the web client.

## Repository layout (planned)

```
/                              project root
├── README.md                  this file
├── CONTRIBUTING.md            developer rules
├── DEVLOG.md                  chronological work log
├── DEPENDENCIES.md            proposed dependency manifest
├── finn-architecture-plan-v1.md   canonical plan
├── docs/
│   ├── adrs/                  architecture decision records
│   ├── threat-models/         STRIDE per component
│   ├── runbooks/              operational runbooks
│   └── compliance/            compliance source citations & mapping
├── services/                  (Phase 0+) per-service workspaces
├── packages/                  (Phase 0+) shared libraries
├── prompts/                   (Phase 1+) versioned LLM prompts
├── infra/                     (Phase 0+) Terraform for GCP
├── tests/
│   └── adversarial/           (Phase 0+) prompt-injection corpus, cross-tenant suite
├── .github/workflows/         (Phase 0+) CI pipelines
└── .husky/ or lefthook.yml    (Phase 0+) pre-commit hooks
```

Directories appear in the filesystem only when their phase begins. No empty scaffolding folders.

## Contact

For security disclosures: do not file public issues. Email `security@finanshels.com` (or DM the founder).

For non-security questions: open a GitHub Discussion (once the repo has a remote).
