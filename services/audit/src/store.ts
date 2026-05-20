/**
 * In-memory store, Phase 0 only. Replaced by AlloyDB + Cloud Storage
 * Bucket Lock in Phase 0 Week 3 (see plan §10).
 *
 * Per-tenant signing keys here are placeholders; the real
 * implementation fetches per-tenant key material from Cloud KMS HSM.
 */
import { ChainAppender, type SignerOptions, type VerifyResult, verify } from '@finn/audit-chain';
import type { AuditEventInput, SignedAuditEvent, TenantId } from '@finn/types';

export interface AuditStore {
  append(event: AuditEventInput): SignedAuditEvent;
  list(tenantId: TenantId): ReadonlyArray<SignedAuditEvent>;
  verifyTenant(tenantId: TenantId): VerifyResult;
}

export const createInMemoryStore = (opts: {
  signingKeyFor: (tenantId: TenantId) => SignerOptions;
}): AuditStore => {
  const chains = new Map<TenantId, SignedAuditEvent[]>();
  const appenders = new Map<TenantId, ChainAppender>();

  const getAppender = (tenantId: TenantId): ChainAppender => {
    let a = appenders.get(tenantId);
    if (!a) {
      a = new ChainAppender(opts.signingKeyFor(tenantId));
      appenders.set(tenantId, a);
    }
    return a;
  };

  return {
    append(event) {
      const signed = getAppender(event.tenantId).append(event);
      const list = chains.get(event.tenantId) ?? [];
      list.push(signed);
      chains.set(event.tenantId, list);
      return signed;
    },
    list(tenantId) {
      return chains.get(tenantId) ?? [];
    },
    verifyTenant(tenantId) {
      return verify(chains.get(tenantId) ?? [], opts.signingKeyFor(tenantId));
    },
  };
};
