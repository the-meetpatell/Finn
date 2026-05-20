/**
 * Hash chain primitive for Finn's audit log.
 *
 * Each event is HMAC-SHA-256 signed over a canonical JSON encoding of
 * (event fields) + "|" + prevHash. The first event in a tenant's chain
 * references the genesis hash, which is deterministic per tenant.
 *
 * Tamper detection: any retroactive edit to event fields invalidates
 * that event's `signedHash` AND every subsequent event's `prevHash`.
 *
 * Per-tenant signing keys live in Cloud KMS (FIPS 140-2 Level 3 HSM).
 * This package only takes the key material as a hex string — it does
 * not talk to KMS directly. Callers fetch the key (via Cloud KMS Sign
 * or by decrypting an envelope-wrapped DEK) and pass it in.
 *
 * See ADR-005 and plan §10.
 */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import {
  type AuditEventInput,
  AuditEventInputSchema,
  type SignedAuditEvent,
  SignedAuditEventSchema,
  type TenantId,
} from '@finn/types';

const SHA256_HEX_LEN = 64;
const MIN_KEY_BYTES = 32;

/**
 * Deterministic genesis hash for a tenant's chain. The first event's
 * `prevHash` is this value.
 */
export const genesisHash = (tenantId: TenantId): string => {
  return createHash('sha256').update(`genesis|${tenantId}`).digest('hex');
};

/**
 * Canonical string encoding of an audit event. Keys appear in a fixed
 * order; values are JSON-encoded with no whitespace. Stable across
 * implementations as long as the field set is the same.
 */
export const canonicalize = (event: AuditEventInput): string => {
  return JSON.stringify({
    tenantId: event.tenantId,
    ts: event.ts,
    actor: {
      type: event.actor.type,
      id: event.actor.id,
      ...(event.actor.version !== undefined ? { version: event.actor.version } : {}),
    },
    action: event.action,
    target: { type: event.target.type, id: event.target.id },
    payloadHash: event.payloadHash,
    sourceService: event.sourceService,
    requestId: event.requestId,
  });
};

export interface SignerOptions {
  readonly tenantId: TenantId;
  /** 32+ bytes of HMAC key material, hex-encoded. Fetched from Cloud KMS by the caller. */
  readonly signingKeyHex: string;
  readonly signingKeyId: string;
}

const keyOrThrow = (hex: string): Buffer => {
  const key = Buffer.from(hex, 'hex');
  if (key.length < MIN_KEY_BYTES) {
    throw new Error(`signing key too short: have ${key.length} bytes, need >= ${MIN_KEY_BYTES}`);
  }
  return key;
};

/**
 * Sign a single audit event, producing a chained SignedAuditEvent.
 * Throws on schema violations or tenant mismatch.
 */
export const sign = (
  event: AuditEventInput,
  prevHashHex: string,
  opts: SignerOptions,
): SignedAuditEvent => {
  const parsed = AuditEventInputSchema.parse(event);
  if (parsed.tenantId !== opts.tenantId) {
    throw new Error('tenantId mismatch between event and signer');
  }
  if (!/^[0-9a-f]{64}$/.test(prevHashHex)) {
    throw new Error('prevHash must be SHA-256 hex (64 chars)');
  }
  const key = keyOrThrow(opts.signingKeyHex);
  const hmac = createHmac('sha256', key);
  hmac.update(canonicalize(parsed));
  hmac.update('|');
  hmac.update(prevHashHex);
  const signedHash = hmac.digest('hex');
  return SignedAuditEventSchema.parse({
    ...parsed,
    prevHash: prevHashHex,
    signedHash,
    signingKeyId: opts.signingKeyId,
  });
};

export type VerifyResult =
  | { readonly ok: true; readonly lastHash: string; readonly count: number }
  | { readonly ok: false; readonly failedAtIndex: number; readonly reason: string };

/**
 * Verify a sequence of signed audit events for a single tenant.
 *
 * Checks:
 *   1. Every event is for the expected tenant.
 *   2. The first event's prevHash equals genesisHash(tenantId).
 *   3. Each subsequent event's prevHash equals the previous event's signedHash.
 *   4. Each event's signedHash recomputes correctly under the signing key.
 *
 * Returns ok=true with the chain tip on success, or ok=false with the
 * failing index and a reason string.
 */
export const verify = (
  events: ReadonlyArray<SignedAuditEvent>,
  opts: SignerOptions,
): VerifyResult => {
  const key = keyOrThrow(opts.signingKeyHex);
  let expectedPrev = genesisHash(opts.tenantId);
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    if (e === undefined) {
      return { ok: false, failedAtIndex: i, reason: 'undefined event in array' };
    }
    if (e.tenantId !== opts.tenantId) {
      return { ok: false, failedAtIndex: i, reason: `tenantId mismatch at index ${i}` };
    }
    if (e.prevHash !== expectedPrev) {
      return {
        ok: false,
        failedAtIndex: i,
        reason: `prevHash mismatch at index ${i}: expected ${expectedPrev}, got ${e.prevHash}`,
      };
    }
    const hmac = createHmac('sha256', key);
    hmac.update(canonicalize(e));
    hmac.update('|');
    hmac.update(e.prevHash);
    const recomputed = hmac.digest('hex');
    const recomputedBuf = Buffer.from(recomputed, 'hex');
    const claimedBuf = Buffer.from(e.signedHash, 'hex');
    if (recomputedBuf.length !== claimedBuf.length || !timingSafeEqual(recomputedBuf, claimedBuf)) {
      return { ok: false, failedAtIndex: i, reason: `signedHash mismatch at index ${i}` };
    }
    expectedPrev = e.signedHash;
  }
  return { ok: true, lastHash: expectedPrev, count: events.length };
};

/**
 * Stateful chain appender. Convenience wrapper over `sign` that
 * tracks the chain tip. Use one instance per (tenant, signing key).
 */
export class ChainAppender {
  private currentTip: string;
  constructor(private readonly opts: SignerOptions) {
    this.currentTip = genesisHash(opts.tenantId);
  }
  get tip(): string {
    return this.currentTip;
  }
  append(event: AuditEventInput): SignedAuditEvent {
    const signed = sign(event, this.currentTip, this.opts);
    this.currentTip = signed.signedHash;
    return signed;
  }
}

void SHA256_HEX_LEN; // kept for documentation; intentionally referenced
