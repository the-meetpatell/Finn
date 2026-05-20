# ADR-014 — Pre-Commit Hooks + CI Gates Mandatory From Commit 1

| Field | Value |
|---|---|
| Status | Accepted |
| Date | 2026-05-21 |
| Author | Lead Engineer |

## Decision

From the first commit, the repository enforces:

- Pre-commit hooks: `gitleaks`, formatter, linter, type-check, `vitest related`, commit-msg conventional-commits.
- CI gates: lint, typecheck, unit/integration tests, adversarial cross-tenant suite, secret scan (gitleaks + trufflehog), SCA (Trivy), SAST (Semgrep + CodeQL), IaC scan (Checkov + tfsec), license check, SBOM, PR-discipline check for `ai-assisted` PRs.

Hook manager: **lefthook** (single Go binary; faster than Husky).

## Why

Retrofitting security gates is expensive. Starting them on day one costs near-nothing and locks in habit + tooling.

## Consequences

- New developers install lefthook + gitleaks via `pnpm install` (lefthook auto-installs hooks) and `brew install gitleaks`.
- No PR can merge with a failing required check.
- The `ai-assisted` label triggers extra reviewer + PR-description discipline.
