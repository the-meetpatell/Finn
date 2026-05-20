# ADR-015 — Web Client: Next.js 16 App Router, Server Components Only

| Field | Value |
|---|---|
| Status | Accepted |
| Date | 2026-05-21 |
| Author | Lead Engineer |

## Decision

The `web` workspace is a Next.js 16 application using the App Router. Default is Server Components. Client Components are opt-in (`"use client"`) and must justify their use. No client-side secrets, ever.

## Why

- **RSC keeps secrets server-side** by construction — no accidental leaking via client bundles.
- **Streaming + partial prerendering** improve LCP for the conversational CFO surface.
- **Cache Components** (Next.js 16) align with our caching strategy.
- **First-class hosting on Vercel or Cloud Run.** Both are viable.

## Consequences

- `services/web` workspace at `services/web` (not `packages/web`, because it ships to production).
- Next.js 16, React 19, TypeScript strict.
- Authentication via WorkOS Server Components patterns; no client-side token handling.
