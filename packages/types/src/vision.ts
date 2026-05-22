/**
 * Long-term vision types (NOT Phase 1).
 *
 * Types reserved here describe shapes from `docs/finn-platform-vision.md` —
 * money-movement authorization, policy decisions, dual-approval, etc. They
 * return on a named rung of `docs/finn-roadmap.md` (PolicyDecision +
 * PolicyInput return at Rung 3 alongside OPA / Vault / step-up auth).
 *
 * Phase 1 services MUST NOT import from this module. Authorization at Phase 1
 * is inline TS middleware per ADR-018 — there is no shared policy contract.
 */
import { z } from 'zod';
import { ActorSchema, TenantIdSchema } from './index.js';

// ---------- Policy decision contract (Rung 3) ----------

export const PolicyDecisionSchema = z.object({
  decision: z.enum(['allow', 'require_approval', 'require_dual_approval', 'deny']),
  reasons: z.array(z.string()),
  requiredApproverRole: z.enum(['Owner', 'Admin', 'Finance Lead', 'Approver']).nullable(),
  ttlSeconds: z.number().int().nonnegative(),
  decisionId: z.string().min(1),
});
export type PolicyDecision = z.infer<typeof PolicyDecisionSchema>;

export const PolicyInputSchema = z.object({
  tenantId: TenantIdSchema,
  actor: ActorSchema,
  action: z.string().min(1),
  resource: z
    .object({
      tenantId: TenantIdSchema,
      amountMinor: z.number().int().nonnegative().optional(),
      currency: z.string().length(3).optional(),
    })
    .passthrough(),
  context: z.object({
    time: z.string().datetime({ offset: true }),
    userPresent: z.boolean(),
    ipClass: z.enum(['internal', 'external', 'unknown']),
    anomalySignals: z.array(z.string()).default([]),
  }),
});
export type PolicyInput = z.infer<typeof PolicyInputSchema>;
