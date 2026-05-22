import { Nav } from '../../components/nav';
import {
  Badge,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Container,
  Grid,
  Stack,
} from '../../components/ui';
import { getSessionOrRedirect } from '../../lib/session';

export const metadata = { title: 'Dashboard — Finn' };

interface Kpi {
  readonly label: string;
  readonly value: string;
  readonly hint: string;
  readonly tone: 'neutral' | 'pending' | 'posted' | 'danger' | 'info';
}

const PLACEHOLDER_KPIS: readonly Kpi[] = [
  { label: 'Cash on hand', value: 'AED 1.24M', hint: '4 bank accounts', tone: 'info' },
  { label: 'Burn (30d)', value: 'AED 312K', hint: 'vs. AED 298K last 30d', tone: 'pending' },
  { label: 'Runway', value: '14.2 mo', hint: 'at current burn', tone: 'posted' },
  { label: 'Open invoices', value: '38', hint: 'AED 412K outstanding', tone: 'neutral' },
  { label: 'Pending approvals', value: '6', hint: 'oldest 2 days', tone: 'pending' },
  { label: 'Failed syncs', value: '0', hint: 'last 24h', tone: 'posted' },
];

export default async function DashboardPage() {
  const session = await getSessionOrRedirect();
  return (
    <>
      <Nav session={session} current="/dashboard" />
      <Container size="xl">
        <Stack gap="lg" as="main" className="pb-[max(var(--safe-bottom),2rem)]">
          <header className="flex flex-col gap-1">
            <h1 className="font-semibold" style={{ fontSize: 'var(--text-fluid-2xl)' }}>
              Dashboard
            </h1>
            <p className="text-[var(--muted)]" style={{ fontSize: 'var(--text-fluid-sm)' }}>
              {session.tenantName} — live operating snapshot
            </p>
          </header>

          <Grid cols={{ base: 1, sm: 2, lg: 3 }} gap="md">
            {PLACEHOLDER_KPIS.map((kpi) => (
              <Card key={kpi.label} padding="md">
                <Stack gap="sm">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[var(--muted)] text-sm">{kpi.label}</span>
                    <Badge tone={kpi.tone}>live</Badge>
                  </div>
                  <div
                    className="amount font-semibold tracking-tight"
                    style={{ fontSize: 'var(--text-fluid-2xl)' }}
                  >
                    {kpi.value}
                  </div>
                  <div className="text-[var(--muted)] text-xs sm:text-sm">{kpi.hint}</div>
                </Stack>
              </Card>
            ))}
          </Grid>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>What Finn did today</CardTitle>
                <CardDescription>
                  Auto-categorised, reconciled, and queued for review.
                </CardDescription>
              </div>
            </CardHeader>
            <ul className="flex flex-col divide-y" style={{ borderColor: 'var(--border)' }}>
              {[
                'Categorised 42 transactions from Mashreq business current',
                'Matched 6 invoices to incoming payments',
                'Queued 2 reimbursements for approval',
                'Flagged 1 duplicate vendor invoice',
              ].map((line) => (
                <li
                  key={line}
                  className="py-3 first:pt-0 last:pb-0 flex items-start gap-3 text-sm sm:text-base"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <span
                    className="mt-1 inline-block h-2 w-2 rounded-full"
                    style={{ background: 'var(--success)' }}
                    aria-hidden
                  />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </Card>
        </Stack>
      </Container>
    </>
  );
}
