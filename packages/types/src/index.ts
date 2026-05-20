/**
 * Shared types and Zod schemas for Finn.
 *
 * This package is the single source of truth for types that cross service boundaries
 * (HTTP contracts, gRPC contracts, audit-event shapes, tenant identifiers).
 *
 * Imported by every service. No runtime side effects — types and schemas only.
 */
import { z } from 'zod';

// ---------- Branded primitive types ----------

declare const __brand: unique symbol;
type Brand<T, B> = T & { readonly [__brand]: B };

export type TenantId = Brand<string, 'TenantId'>;
export type UserId = Brand<string, 'UserId'>;
export type AgentInstanceId = Brand<string, 'AgentInstanceId'>;
export type RequestId = Brand<string, 'RequestId'>;
export type IdempotencyKey = Brand<string, 'IdempotencyKey'>;

const uuidAnyRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const TenantIdSchema = z
  .string()
  .regex(uuidAnyRegex, 'tenantId must be a UUID')
  .transform((s) => s as TenantId);

export const UserIdSchema = z
  .string()
  .regex(uuidAnyRegex, 'userId must be a UUID')
  .transform((s) => s as UserId);

export const RequestIdSchema = z
  .string()
  .regex(uuidAnyRegex, 'requestId must be a UUID')
  .transform((s) => s as RequestId);

export const IdempotencyKeySchema = z
  .string()
  .regex(uuidAnyRegex, 'idempotencyKey must be a UUID')
  .transform((s) => s as IdempotencyKey);

// ---------- Audit event schema ----------

export const ActorSchema = z.object({
  type: z.enum(['user', 'agent', 'system']),
  id: z.string().min(1),
  version: z.string().optional(),
});
export type Actor = z.infer<typeof ActorSchema>;

export const AuditEventInputSchema = z.object({
  tenantId: TenantIdSchema,
  ts: z.string().datetime({ offset: true }),
  actor: ActorSchema,
  action: z
    .string()
    .min(1)
    .regex(/^[a-z][a-z0-9_.-]*$/, 'action must be lowercase snake/dot-case'),
  target: z.object({ type: z.string().min(1), id: z.string().min(1) }),
  payloadHash: z.string().regex(/^[0-9a-f]{64}$/, 'payloadHash must be SHA-256 hex'),
  sourceService: z.string().min(1),
  requestId: RequestIdSchema,
});
export type AuditEventInput = z.infer<typeof AuditEventInputSchema>;

export const SignedAuditEventSchema = AuditEventInputSchema.extend({
  prevHash: z.string().regex(/^[0-9a-f]{64}$/, 'prevHash must be SHA-256 hex'),
  signedHash: z.string().regex(/^[0-9a-f]{64}$/, 'signedHash must be HMAC-SHA-256 hex'),
  signingKeyId: z.string().min(1),
});
export type SignedAuditEvent = z.infer<typeof SignedAuditEventSchema>;

// ---------- Policy decision contract ----------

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

// ---------- Health response ----------

export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.string(),
  version: z.string(),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
