# ADR-001 — Backend Language: TypeScript on Node.js + Fastify

| Field | Value |
|---|---|
| Status | Accepted |
| Date | 2026-05-21 |
| Author | Lead Engineer |

## Decision

TypeScript on Node.js 24 LTS is the primary backend language. Fastify is the HTTP framework. The web client uses Next.js 16 (also TypeScript). A single monorepo holds all services and shared packages.

## Why

- **One language across stack.** Web (Next.js), services (Fastify), agents (Temporal SDK), schemas (Zod) all in TypeScript. One hire pool. Shared type definitions in `packages/types`.
- **Anthropic SDK first-class.** `@anthropic-ai/sdk` is best-in-class for TypeScript; tool-use validation aligns naturally with Zod.
- **Strong type safety at the boundary.** Zod schemas double as runtime validators for HTTP bodies and LLM tool-call outputs.
- **Mature LLM tooling ecosystem.** Temporal TypeScript SDK is production-grade.
- **Fastify over Express.** Faster cold-start on Cloud Run, native JSON-Schema validation, lower memory footprint, ergonomic plugin architecture.

## Alternatives considered

- **Python (FastAPI):** Strong ML ecosystem, but we're calling Claude via API — the ML advantage is moot. Two-language stack increases hire cost.
- **Go:** Excellent for high-throughput services but weaker LLM tooling; team velocity slower for the iteration-heavy work of Phase 0–2.
- **Rust:** Wrong tool for application-layer code at this stage.

## Consequences

- Node.js 24 LTS pinned in `.nvmrc` and `package.json` engines.
- `strict: true` TypeScript across the monorepo, plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`.
- ESM-only (`"type": "module"` in package.jsons; `NodeNext` module resolution).
- Fastify with `@fastify/sensible`, `@fastify/cors`, `@fastify/helmet`, and Zod via `@fastify/type-provider-zod` or in-app Zod (defer plugin choice until first service).
