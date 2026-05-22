/**
 * Deterministic synthetic SME data for Phase 1 dev + tests.
 *
 * NO real PII, NO real bank account numbers, NO real vendor data.
 * Values are plausible UAE SME amounts (AED minor units) and vendor names
 * are obviously fictional ("Acme Stationery LLC", "Burj Coffee Roasters").
 *
 * Stands in for the read-only Lean / Zoho / Xero / QuickBooks connector output
 * until the `connectors` service exists. Once real (sandbox) connections are
 * wired up, this remains the fixture source for tests + eval-harness.
 */
import type { TenantId } from '@finn/types';

export type Direction = 'inflow' | 'outflow';

export interface SeedBankTransaction {
  readonly id: string;
  readonly tenantId: TenantId;
  readonly postedAt: string; // YYYY-MM-DD
  readonly amountMinor: number;
  readonly currency: 'AED';
  readonly description: string;
  readonly normalisedPayee: string;
  readonly direction: Direction;
  readonly category:
    | 'sales'
    | 'office_supplies'
    | 'meals'
    | 'rent'
    | 'salaries'
    | 'utilities'
    | 'fx_fee'
    | 'refund';
}

const VENDORS: ReadonlyArray<{
  payee: string;
  description: string;
  category: SeedBankTransaction['category'];
  direction: Direction;
  amount: number;
}> = [
  {
    payee: 'Acme Stationery LLC',
    description: 'POS PURCHASE - ACME STAT - DXB',
    category: 'office_supplies',
    direction: 'outflow',
    amount: 23450,
  },
  {
    payee: 'Burj Coffee Roasters',
    description: 'CARD - BURJ COFFEE - JLT',
    category: 'meals',
    direction: 'outflow',
    amount: 4200,
  },
  {
    payee: 'Sheikh Zayed Towers Property Mgmt',
    description: 'TRANSFER - SZ TOWERS RENT MAY',
    category: 'rent',
    direction: 'outflow',
    amount: 1850000,
  },
  {
    payee: 'DEWA',
    description: 'BILL PAYMENT - DEWA #4421-887',
    category: 'utilities',
    direction: 'outflow',
    amount: 142300,
  },
  {
    payee: 'Etisalat Business',
    description: 'AUTOPAY - ETISALAT B - 9883',
    category: 'utilities',
    direction: 'outflow',
    amount: 89500,
  },
  {
    payee: 'Payroll - WPS Batch',
    description: 'SALARY DISBURSEMENT - WPS BATCH 2026-05-A',
    category: 'salaries',
    direction: 'outflow',
    amount: 8754500,
  },
  {
    payee: 'Customer: Falcon Logistics FZE',
    description: 'INWARD REMIT - FALCON LOGISTICS - INV 2026-104',
    category: 'sales',
    direction: 'inflow',
    amount: 4250000,
  },
  {
    payee: 'Customer: Pearl Marina Holdings',
    description: 'INWARD REMIT - PEARL MARINA - INV 2026-108',
    category: 'sales',
    direction: 'inflow',
    amount: 6850000,
  },
  {
    payee: 'Customer: Oasis Tech Solutions',
    description: 'INWARD REMIT - OASIS TECH - INV 2026-109',
    category: 'sales',
    direction: 'inflow',
    amount: 1875500,
  },
  {
    payee: 'FX Conversion Fee',
    description: 'BANK CHARGE - FX SPREAD - INWARD USD',
    category: 'fx_fee',
    direction: 'outflow',
    amount: 12450,
  },
  {
    payee: 'Refund: Burj Coffee Roasters',
    description: 'REVERSAL - BURJ COFFEE - DUPL POS',
    category: 'refund',
    direction: 'inflow',
    amount: 4200,
  },
];

/**
 * Generate a deterministic set of transactions for a given tenant + period.
 * Same inputs always produce the same output.
 */
export const generateMonthlyTransactions = (
  tenantId: TenantId,
  periodYYYYMM: string,
): SeedBankTransaction[] => {
  if (!/^\d{4}-\d{2}$/.test(periodYYYYMM)) {
    throw new Error(`invalid period: ${periodYYYYMM} (expected YYYY-MM)`);
  }
  return VENDORS.map((v, i) => {
    const dayOfMonth = String(((i * 3) % 27) + 1).padStart(2, '0');
    return {
      id: `${periodYYYYMM}-${tenantId.slice(0, 8)}-${String(i).padStart(3, '0')}`,
      tenantId,
      postedAt: `${periodYYYYMM}-${dayOfMonth}`,
      amountMinor: v.amount,
      currency: 'AED' as const,
      description: v.description,
      normalisedPayee: v.payee,
      direction: v.direction,
      category: v.category,
    };
  });
};

/**
 * Suggested chart-of-accounts mapping per category. Retained from v1.1 as a
 * fixture for any reconciliation / categorisation tests; Phase 1 does not
 * draft journal entries (Finn reads from external accounting, doesn't own a
 * ledger — see finn-phase-1-product.md). Mappings are tenant-specific in
 * the v1.1 vision (`finn-platform-vision.md`).
 */
export interface AccountMapping {
  readonly debit: string;
  readonly credit: string;
}

export const DEFAULT_AED_COA: Record<
  SeedBankTransaction['category'],
  (direction: Direction) => AccountMapping
> = {
  sales: () => ({ debit: '1100', credit: '4000' }), // Cash ← Sales revenue
  office_supplies: () => ({ debit: '6100', credit: '1100' }),
  meals: () => ({ debit: '6200', credit: '1100' }),
  rent: () => ({ debit: '6300', credit: '1100' }),
  salaries: () => ({ debit: '6400', credit: '1100' }),
  utilities: () => ({ debit: '6500', credit: '1100' }),
  fx_fee: () => ({ debit: '6900', credit: '1100' }),
  refund: () => ({ debit: '1100', credit: '6200' }), // Cash ← Meals (refund reversal)
};
