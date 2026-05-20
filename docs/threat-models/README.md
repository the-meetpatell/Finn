# Threat models

One file per service. Mandatory before that service ships any code that handles tenant data, executes side effects, or is reachable from public ingress. STRIDE template + per-component analysis.

Order of authoring (matches plan §14 Phase 0 exit criteria):

1. [`identity.md`](identity.md)
2. [`policy-engine.md`](policy-engine.md)
3. [`audit.md`](audit.md)
4. [`ledger.md`](ledger.md)

Subsequent services (`banking`, `tax`, `document`, `cfo-orchestrator`, `agent-workers`, `notify`) each require a threat model added in the PR that introduces the service.
