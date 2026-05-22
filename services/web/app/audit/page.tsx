import { Nav } from '../../components/nav';
import { Badge, Card, Container, Stack } from '../../components/ui';
import { fmtDateTime } from '../../lib/format';
import { getSessionOrRedirect } from '../../lib/session';

export const metadata = { title: 'Audit log — Finn' };

interface AuditEntry {
  readonly id: string;
  readonly ts: string;
  readonly actor: string;
  readonly action: string;
  readonly target: string;
  readonly tone: 'info' | 'pending' | 'posted' | 'danger' | 'neutral';
}

const PLACEHOLDER_LOG: readonly AuditEntry[] = [
  {
    id: 'e1',
    ts: '2026-05-21T08:42:00+04:00',
    actor: 'Finn',
    action: 'Queued reimbursement',
    target: 'Sara Khan — AED 1,840',
    tone: 'pending',
  },
  {
    id: 'e2',
    ts: '2026-05-21T08:31:00+04:00',
    actor: 'Finn',
    action: 'Categorised batch',
    target: '42 txns · Mashreq',
    tone: 'posted',
  },
  {
    id: 'e3',
    ts: '2026-05-21T07:58:00+04:00',
    actor: 'meet@finanshels.com',
    action: 'Signed in',
    target: '—',
    tone: 'info',
  },
  {
    id: 'e4',
    ts: '2026-05-20T19:12:00+04:00',
    actor: 'Finn',
    action: 'Flagged duplicate invoice',
    target: 'INV-1998 vs INV-2003',
    tone: 'danger',
  },
];

export default async function AuditPage() {
  const session = await getSessionOrRedirect();
  return (
    <>
      <Nav session={session} current="/audit" />
      <Container size="xl">
        <Stack gap="lg" as="main" className="pb-[max(var(--safe-bottom),2rem)]">
          <header className="flex flex-col gap-1">
            <h1 className="font-semibold" style={{ fontSize: 'var(--text-fluid-2xl)' }}>
              Audit log
            </h1>
            <p className="text-[var(--muted)]" style={{ fontSize: 'var(--text-fluid-sm)' }}>
              Tamper-evident chain. Phase 1 surfaces full hash verification.
            </p>
          </header>

          <Card padding="none">
            <ol className="flex flex-col divide-y" style={{ borderColor: 'var(--border)' }}>
              {PLACEHOLDER_LOG.map((e) => (
                <li
                  key={e.id}
                  className="px-4 py-3 sm:px-5 sm:py-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <div className="flex flex-col gap-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{e.action}</span>
                      <Badge tone={e.tone}>{e.actor === 'Finn' ? 'agent' : 'human'}</Badge>
                    </div>
                    <div className="text-[var(--muted)] text-xs sm:text-sm">
                      {e.actor} · {e.target}
                    </div>
                  </div>
                  <time className="text-[var(--muted)] text-xs sm:text-sm whitespace-nowrap">
                    {fmtDateTime(e.ts)}
                  </time>
                </li>
              ))}
            </ol>
          </Card>
        </Stack>
      </Container>
    </>
  );
}
