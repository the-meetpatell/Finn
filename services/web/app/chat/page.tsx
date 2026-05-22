import { Nav } from '../../components/nav';
import { Button, Card, Container, Stack, Textarea } from '../../components/ui';
import { getSessionOrRedirect } from '../../lib/session';

export const metadata = { title: 'CFO Chat — Finn' };

interface ChatMessage {
  readonly id: string;
  readonly role: 'finn' | 'user';
  readonly text: string;
}

const PLACEHOLDER_THREAD: readonly ChatMessage[] = [
  {
    id: 'm1',
    role: 'finn',
    text: 'Morning. Your runway extended by 0.3 months overnight — a deferred invoice cleared. Want a quick summary?',
  },
  { id: 'm2', role: 'user', text: 'Yes. Anything that needs my decision today?' },
  {
    id: 'm3',
    role: 'finn',
    text: 'Two: (1) approve reimbursement of AED 1,840 for Sara — receipts attached; (2) confirm rule change to auto-categorise Etisalat invoices under "Telecom".',
  },
];

export default async function ChatPage() {
  const session = await getSessionOrRedirect();
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Nav session={session} current="/chat" />
      <Container size="lg" className="flex flex-1 flex-col pb-[max(var(--safe-bottom),1rem)]">
        <Stack gap="md" className="flex-1">
          <header className="flex flex-col gap-1">
            <h1 className="font-semibold" style={{ fontSize: 'var(--text-fluid-2xl)' }}>
              CFO Chat
            </h1>
            <p className="text-[var(--muted)]" style={{ fontSize: 'var(--text-fluid-sm)' }}>
              Ask Finn anything about {session.tenantName}&apos;s books.
            </p>
          </header>

          <Card padding="sm" className="flex-1 overflow-y-auto">
            <ul className="flex flex-col gap-3">
              {PLACEHOLDER_THREAD.map((m) => (
                <li
                  key={m.id}
                  className={
                    m.role === 'user'
                      ? 'self-end max-w-[85%] sm:max-w-[70%] rounded-2xl rounded-br-md px-4 py-2.5 text-sm sm:text-base'
                      : 'self-start max-w-[90%] sm:max-w-[75%] rounded-2xl rounded-bl-md px-4 py-2.5 text-sm sm:text-base'
                  }
                  style={
                    m.role === 'user'
                      ? { background: 'var(--accent)', color: 'white' }
                      : {
                          background: '#1a2030',
                          color: 'var(--foreground)',
                          border: '1px solid var(--border)',
                        }
                  }
                >
                  {m.text}
                </li>
              ))}
            </ul>
          </Card>

          <form
            action="/chat"
            method="POST"
            className="sticky bottom-0 -mx-4 sm:mx-0 border-t sm:border sm:rounded-xl p-3 sm:p-4"
            style={{ borderColor: 'var(--border)', background: 'var(--card)' }}
          >
            <Stack gap="sm" direction="col" className="sm:flex-row sm:items-end">
              <Textarea
                name="message"
                placeholder="Ask about cash, invoices, runway…"
                rows={2}
                className="flex-1"
                aria-label="Message Finn"
              />
              <Button type="submit" variant="primary" size="md" fullWidth className="sm:!w-auto">
                Send
              </Button>
            </Stack>
          </form>
        </Stack>
      </Container>
    </div>
  );
}
