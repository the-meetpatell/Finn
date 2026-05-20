/**
 * Double-entry journal primitives. Phase 0: in-memory, schema-validated.
 * Phase 0 Week 3: replaced with AlloyDB + RLS + DB CHECK on sum equality.
 *
 * The fundamental invariant: sum(debit_minor) === sum(credit_minor)
 * per JournalEntry. This is enforced here AND at the DB layer when
 * we land the migration. Belt and braces.
 */

import { TenantIdSchema } from '@finn/types';
import { z } from 'zod';

export const JournalLineSchema = z
  .object({
    accountCode: z.string().min(1),
    debitMinor: z.number().int().nonnegative(),
    creditMinor: z.number().int().nonnegative(),
    currency: z.string().length(3).toUpperCase(),
    memo: z.string().max(512).optional(),
  })
  .refine((l) => l.debitMinor > 0 !== l.creditMinor > 0, {
    message: 'each line must have either debit > 0 or credit > 0, never both, never neither',
  });
export type JournalLine = z.infer<typeof JournalLineSchema>;

export const JournalEntryInputSchema = z
  .object({
    tenantId: TenantIdSchema,
    postedAt: z.string().datetime({ offset: true }),
    period: z.string().regex(/^\d{4}-\d{2}$/, 'period must be YYYY-MM'),
    lines: z.array(JournalLineSchema).min(2),
    createdByAgent: z.string().min(1).optional(),
    sourceEventId: z.string().uuid().optional(),
  })
  .refine((e) => e.lines.every((l) => l.currency === e.lines[0]?.currency), {
    message: 'all lines must share a currency (FX multi-currency entries not supported in Phase 0)',
  })
  .refine(
    (e) =>
      e.lines.reduce((s, l) => s + l.debitMinor, 0) ===
      e.lines.reduce((s, l) => s + l.creditMinor, 0),
    { message: 'debit total must equal credit total (double-entry invariant)' },
  );
export type JournalEntryInput = z.infer<typeof JournalEntryInputSchema>;

export interface PostedEntry extends JournalEntryInput {
  readonly id: string;
  readonly status: 'posted';
}
