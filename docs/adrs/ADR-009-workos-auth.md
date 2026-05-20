# ADR-009 — Identity Provider: WorkOS

| Field | Value |
|---|---|
| Status | Accepted (pending founder confirmation per plan §15 Q6) |
| Date | 2026-05-21 |
| Author | Lead Engineer |

## Decision

WorkOS provides SSO (SAML, OIDC), Directory Sync (SCIM), and AuthKit (password + MFA baseline).

## Why

- **Enterprise SSO + SCIM in one product** — required for the SME-and-up tier from day one.
- **WebAuthn-first MFA** matches NIST 800-63B guidance and the step-up auth flows in plan §5.
- **Vendor compliance posture** (SOC 2 / ISO 27001 aligned) inherits into Finn's audit.

## Alternatives considered

- **Clerk.** UI-first; weaker SCIM + enterprise SSO story.
- **Auth0.** Full-featured but more expensive at our scale; complex configuration surface.
- **Self-hosted (Ory / Hanko / Keycloak).** Operational burden disproportionate before we have a dedicated platform team.

## Consequences

- WorkOS DPA + sub-processor agreement required before any production tenant.
- `@workos-inc/node` added to `DEPENDENCIES.md` when `services/identity` begins.
