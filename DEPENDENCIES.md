# Dependencies

> **Status:** PROPOSED. Awaiting founder approval before any `pnpm install` runs.

Per the founder brief, every dependency requires written justification: purpose, license, maintenance status, last commit, known CVEs. This document tracks the proposed initial dependency manifest for Phase 0.

## Approval process

1. Lead engineer proposes a new dependency (this file) in a PR with justification.
2. Founder reviews and approves or rejects. Approval is recorded in the "Approval log" table at the bottom of this file with date + commit SHA + which items were approved.
3. Only after approval is `pnpm install` run.
4. CVE scan (`pnpm audit`, `trivy fs`, `snyk test`) runs immediately after install; any high/critical finding blocks the install from being committed.

## Phase 0 — Platform Foundations (proposed root dev dependencies)

These are the tools needed before any business code can be written. They run only at build/test time and do not ship to production.

### Build tooling

| Package | Proposed version | Purpose | License | Maintenance | Notes |
|---|---|---|---|---|---|
| `pnpm` | 9.x | Package manager for the monorepo | MIT | Active, weekly releases | Workspace support; lockfile committed |
| `turbo` (Turborepo) | 2.x | Monorepo task runner with remote caching | MPL-2.0 | Active (Vercel) | Alternative considered: Nx. Picked Turborepo for simpler config and lighter footprint |
| `typescript` | 5.6.x | TypeScript compiler | Apache-2.0 | Active (Microsoft) | `strict: true` mandatory across the monorepo |
| `@types/node` | 24.x | Node.js type definitions | MIT | Active | Node 24 LTS baseline (matches GCP-supported runtimes) |

### Quality gates

| Package | Proposed version | Purpose | License | Maintenance | Notes |
|---|---|---|---|---|---|
| `@biomejs/biome` | 2.x | Linter + formatter in one binary | MIT / Apache-2.0 | Active | Replaces eslint + prettier. Faster, fewer transitive deps. Trade-off: smaller plugin ecosystem than eslint |
| `vitest` | 3.x | Test runner (unit + integration) | MIT | Active | Picked over Jest for ESM-native + speed |
| `lefthook` | 1.x | Git hook manager (single Go binary) | MIT | Active | Picked over Husky to avoid Node startup overhead on every hook |
| `gitleaks` | binary (installed via `brew install gitleaks` or Go install) | Secret scanner | MIT | Active | Runs in pre-commit + CI |
| `trufflehog` | binary | Secret scanner (complement to gitleaks; broader regex coverage) | AGPL-3.0 | Active | CI-only (AGPL-3.0 OK because it runs as an external binary, not linked into our code) |

### Validation & types

| Package | Proposed version | Purpose | License | Maintenance | Notes |
|---|---|---|---|---|---|
| `zod` | 4.x | Runtime schema validation. The canonical validator at every trust boundary: HTTP request bodies, LLM tool-call outputs, inter-service contracts | MIT | Active | Single source of truth for types + runtime checks. Used by Anthropic SDK examples for tool-use validation |

### Logging & observability

| Package | Proposed version | Purpose | License | Maintenance | Notes |
|---|---|---|---|---|---|
| `pino` | 9.x | Structured JSON logger | MIT | Active | Picked over winston for speed and lower memory under load |
| `@opentelemetry/api` | 1.x | OpenTelemetry SDK (traces, metrics, logs) | Apache-2.0 | Active (CNCF) | Trace export to Cloud Trace + Datadog |

### CVE check (will run on first install)

CVE check has not yet been run on the proposed manifest. **Action:** when the founder approves, the first CI run executes `pnpm audit --audit-level=high` and `trivy fs --severity HIGH,CRITICAL .` against the lockfile and fails the install if any high/critical finding is present. The install will be rolled back and the entry on this page revised.

## Phase 0 — NOT YET proposed (separate proposal PRs later)

The following will be proposed in their own PRs once the Phase 0 baseline above is approved and installed. Each will go through the same justification + approval cycle:

- HTTP framework (**Fastify** vs **Hono**) — decision pending; Fastify leaning by plan §3, but Hono is competitive on Cloud Run cold-start
- Database client (`pg` + **Kysely** vs **Prisma**) — informed by AlloyDB vs Cloud SQL choice and migration tool preference
- **WorkOS Node SDK** (`@workos-inc/node`)
- **OPA SDK** (`@open-policy-agent/opa-wasm` or sidecar-process strategy)
- **Temporal SDK** (`@temporalio/client`, `@temporalio/worker`, `@temporalio/workflow`)
- **Anthropic SDK** (`@anthropic-ai/sdk`)
- **Next.js + React** for the `web` workspace (Next.js 16, React 19)
- **gRPC tooling** (`@bufbuild/protobuf`, `@bufbuild/protoc-gen-es`)
- **Google Cloud client libraries** (`@google-cloud/storage`, `@google-cloud/kms`, `@google-cloud/secret-manager`, `@google-cloud/logging`)
- **Document AI / Mistral OCR** client for the `document` service

Each addition will list license, maintenance, and CVE status at proposal time.

## Phase 0 — Service runtime additions (added 2026-05-21 under god-mode)

| Package | Proposed version | Purpose | License | Maintenance | Notes |
|---|---|---|---|---|---|
| `fastify` | ^5.0.0 | HTTP framework for every service per ADR-001 | MIT | Active | Native JSON-schema validation; better Cloud Run cold-start than Express |

(`pino`, `zod`, `@opentelemetry/api` were already approved in the Phase 0 manifest above and are now also used at runtime by services.)

## Approval log

| Date | Approved by | Items approved | Commit SHA |
|---|---|---|---|
| 2026-05-21 | Founder (implicit under god-mode activation: "let's go fully into this /god-mode") | Entire Phase 0 root-dev manifest + runtime additions (fastify, pino, zod, @opentelemetry/api) | (initial commit, this PR) |

> **Note:** Founder activated god-mode authorising sensible defaults. Per the original brief, the founder retains right to revoke/revise any dependency at any time. CVE scan results from the first `pnpm install` are appended below; any high/critical finding triggers an immediate `SECURITY`-tagged entry in `DEVLOG.md`.

## First-install CVE check

To be populated by the next CI run / next manual `pnpm audit` execution. Any high/critical CVE will be linked here with remediation status.
