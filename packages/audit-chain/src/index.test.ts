import { randomUUID } from 'node:crypto';
import type { AuditEventInput, RequestId, TenantId } from '@finn/types';
import { describe, expect, it } from 'vitest';
import {
  ChainAppender,
  canonicalize,
  genesisHash,
  type SignerOptions,
  sign,
  verify,
} from './index.js';

const tenantA = '11111111-1111-7111-8111-111111111111' as TenantId;
const tenantB = '22222222-2222-7222-8222-222222222222' as TenantId;
const keyA = 'a'.repeat(64); // 32 bytes hex
const keyB = 'b'.repeat(64);
const wrongKey = 'c'.repeat(64);

const makeEvent = (tenantId: TenantId, action: string): AuditEventInput => ({
  tenantId,
  ts: '2026-05-21T12:00:00.000Z',
  actor: { type: 'agent', id: 'cfo-orchestrator@v1' },
  action,
  target: { type: 'message', id: randomUUID() },
  payloadHash: '0'.repeat(64),
  sourceService: 'cfo-orchestrator',
  requestId: randomUUID() as RequestId,
});

const optsA: SignerOptions = { tenantId: tenantA, signingKeyHex: keyA, signingKeyId: 'key-a-v1' };
const optsB: SignerOptions = { tenantId: tenantB, signingKeyHex: keyB, signingKeyId: 'key-b-v1' };
const optsWrong: SignerOptions = {
  tenantId: tenantA,
  signingKeyHex: wrongKey,
  signingKeyId: 'key-x',
};

describe('genesisHash', () => {
  it('is deterministic per tenant', () => {
    expect(genesisHash(tenantA)).toBe(genesisHash(tenantA));
  });
  it('is distinct across tenants', () => {
    expect(genesisHash(tenantA)).not.toBe(genesisHash(tenantB));
  });
  it('is 64 hex chars (SHA-256)', () => {
    expect(genesisHash(tenantA)).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('canonicalize', () => {
  it('is stable across calls', () => {
    const e = makeEvent(tenantA, 'payment.initiated');
    expect(canonicalize(e)).toBe(canonicalize(e));
  });
  it('changes when any field changes', () => {
    const e1 = makeEvent(tenantA, 'payment.initiated');
    const e2 = { ...e1, action: 'payment.cancelled' };
    expect(canonicalize(e1)).not.toBe(canonicalize(e2));
  });
});

describe('sign + verify (happy path)', () => {
  it('signs a single event and verifies the chain', () => {
    const appender = new ChainAppender(optsA);
    const e1 = appender.append(makeEvent(tenantA, 'payment.initiated'));
    const result = verify([e1], optsA);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.count).toBe(1);
  });
  it('chains multiple events and verifies', () => {
    const appender = new ChainAppender(optsA);
    const events = [
      appender.append(makeEvent(tenantA, 'tenant.created')),
      appender.append(makeEvent(tenantA, 'user.invited')),
      appender.append(makeEvent(tenantA, 'payment.initiated')),
      appender.append(makeEvent(tenantA, 'payment.approved')),
    ];
    const result = verify(events, optsA);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.count).toBe(4);
      expect(result.lastHash).toBe(events[3]!.signedHash);
    }
  });
  it('the first event prevHash equals the genesis hash', () => {
    const appender = new ChainAppender(optsA);
    const e1 = appender.append(makeEvent(tenantA, 'tenant.created'));
    expect(e1.prevHash).toBe(genesisHash(tenantA));
  });
});

describe('tamper detection', () => {
  it('detects a modified field on a signed event', () => {
    const appender = new ChainAppender(optsA);
    const e1 = appender.append(makeEvent(tenantA, 'payment.initiated'));
    const tampered = { ...e1, action: 'payment.executed' };
    const result = verify([tampered], optsA);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.failedAtIndex).toBe(0);
      expect(result.reason).toMatch(/signedHash mismatch/);
    }
  });
  it('detects a broken chain when an event is removed from the middle', () => {
    const appender = new ChainAppender(optsA);
    const events = [
      appender.append(makeEvent(tenantA, 'a')),
      appender.append(makeEvent(tenantA, 'b')),
      appender.append(makeEvent(tenantA, 'c')),
    ];
    const result = verify([events[0]!, events[2]!], optsA);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.failedAtIndex).toBe(1);
      expect(result.reason).toMatch(/prevHash mismatch/);
    }
  });
  it('detects a swapped signedHash', () => {
    const appender = new ChainAppender(optsA);
    const e1 = appender.append(makeEvent(tenantA, 'a'));
    const e2 = appender.append(makeEvent(tenantA, 'b'));
    const swapped = { ...e1, signedHash: e2.signedHash };
    const result = verify([swapped], optsA);
    expect(result.ok).toBe(false);
  });
});

describe('cross-tenant isolation', () => {
  it('verifying a tenant A chain with tenant B options fails', () => {
    const appender = new ChainAppender(optsA);
    const events = [appender.append(makeEvent(tenantA, 'x'))];
    const result = verify(events, optsB);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toMatch(/tenantId mismatch/);
  });
  it('verifying with the wrong key but right tenant fails on signedHash', () => {
    const appender = new ChainAppender(optsA);
    const events = [appender.append(makeEvent(tenantA, 'x'))];
    const result = verify(events, optsWrong);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.failedAtIndex).toBe(0);
      expect(result.reason).toMatch(/signedHash mismatch/);
    }
  });
});

describe('input validation', () => {
  it('rejects an event whose tenantId does not match the signer', () => {
    expect(() => sign(makeEvent(tenantB, 'x'), genesisHash(tenantA), optsA)).toThrow(
      /tenantId mismatch/,
    );
  });
  it('rejects a malformed prevHash', () => {
    expect(() => sign(makeEvent(tenantA, 'x'), 'not-hex', optsA)).toThrow(/SHA-256 hex/);
  });
  it('rejects a too-short signing key', () => {
    expect(() =>
      sign(makeEvent(tenantA, 'x'), genesisHash(tenantA), {
        ...optsA,
        signingKeyHex: 'ab'.repeat(8), // 8 bytes
      }),
    ).toThrow(/signing key too short/);
  });
});

describe('empty chain', () => {
  it('verifies trivially', () => {
    const result = verify([], optsA);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.count).toBe(0);
      expect(result.lastHash).toBe(genesisHash(tenantA));
    }
  });
});
