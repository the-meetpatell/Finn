/**
 * Floor policy — the platform-wide minimum policy floor.
 *
 * Tenants may TIGHTEN by stacking additional rules on top, but cannot
 * loosen below the floor. The floor is enforced by THIS code, not by
 * any tenant-supplied Rego bundle.
 *
 * See ADR-011 and plan §6.
 */

import { randomUUID } from 'node:crypto';
import type { PolicyDecision, PolicyInput } from '@finn/types';

const PAYMENT_DUAL_APPROVAL_THRESHOLD_MINOR = 5_000_000; // AED 50,000 in fils
const PAYMENT_STEP_UP_THRESHOLD_MINOR = 1_000_000; // AED 10,000 in fils
const DEFAULT_TTL_SECONDS = 3600;

const decisionId = () => `dec_${randomUUID()}`;

export const evaluateFloor = (input: PolicyInput): PolicyDecision => {
  const { action, resource, context } = input;

  // Cross-tenant guard — invariant: resource tenant must match request tenant.
  if (resource.tenantId !== input.tenantId) {
    return {
      decision: 'deny',
      reasons: ['cross_tenant_resource_access'],
      requiredApproverRole: null,
      ttlSeconds: 0,
      decisionId: decisionId(),
    };
  }

  // Outbound payments — at least one human approval required; dual control above threshold.
  if (action === 'payment.initiateOutbound') {
    const amount = resource.amountMinor ?? 0;
    if (amount >= PAYMENT_DUAL_APPROVAL_THRESHOLD_MINOR) {
      return {
        decision: 'require_dual_approval',
        reasons: ['payment_above_dual_control_threshold'],
        requiredApproverRole: 'Owner',
        ttlSeconds: DEFAULT_TTL_SECONDS,
        decisionId: decisionId(),
      };
    }
    return {
      decision: 'require_approval',
      reasons: [
        'payment_requires_human_approval',
        ...(amount >= PAYMENT_STEP_UP_THRESHOLD_MINOR ? ['step_up_required'] : []),
      ],
      requiredApproverRole: 'Finance Lead',
      ttlSeconds: DEFAULT_TTL_SECONDS,
      decisionId: decisionId(),
    };
  }

  // Tax submission — always approval + step-up.
  if (action === 'tax.submit') {
    return {
      decision: 'require_approval',
      reasons: ['tax_submission_requires_approval', 'step_up_required'],
      requiredApproverRole: 'Owner',
      ttlSeconds: DEFAULT_TTL_SECONDS,
      decisionId: decisionId(),
    };
  }

  // Vendor bank-detail change — dual approval + cooling period (cooling enforced by caller).
  if (action === 'vendor.updateBankDetails') {
    return {
      decision: 'require_dual_approval',
      reasons: ['vendor_bank_change_high_fraud_risk'],
      requiredApproverRole: 'Owner',
      ttlSeconds: DEFAULT_TTL_SECONDS,
      decisionId: decisionId(),
    };
  }

  // Anomaly compound flag elevates any base decision.
  if (context.anomalySignals.length > 0) {
    return {
      decision: 'require_dual_approval',
      reasons: ['anomaly_signals_present', ...context.anomalySignals],
      requiredApproverRole: 'Owner',
      ttlSeconds: DEFAULT_TTL_SECONDS,
      decisionId: decisionId(),
    };
  }

  // Read-only or low-risk actions allow through.
  if (action.endsWith('.list') || action.endsWith('.get') || action.endsWith('.forecast')) {
    return {
      decision: 'allow',
      reasons: ['read_only_action'],
      requiredApproverRole: null,
      ttlSeconds: DEFAULT_TTL_SECONDS,
      decisionId: decisionId(),
    };
  }

  // Default-deny.
  return {
    decision: 'deny',
    reasons: ['no_matching_floor_rule_default_deny'],
    requiredApproverRole: null,
    ttlSeconds: 0,
    decisionId: decisionId(),
  };
};
