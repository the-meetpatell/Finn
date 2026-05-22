import {
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Container,
  Input,
  Stack,
} from '../../components/ui';

export const metadata = { title: 'Sign in — Finn' };

export default function LoginPage() {
  return (
    <main className="min-h-[100dvh] flex items-center justify-center py-8 sm:py-12">
      <Container size="sm">
        <Card padding="lg">
          <CardHeader>
            <div>
              <CardTitle>Sign in to Finn</CardTitle>
              <CardDescription>Development sign-in — WorkOS lands in phase 1.</CardDescription>
            </div>
          </CardHeader>
          <form action="/api/session" method="POST">
            <Stack gap="md">
              <Input
                label="Work email"
                name="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="you@finanshels.com"
                required
              />
              <Input
                label="Tenant"
                name="tenant"
                type="text"
                autoComplete="organization"
                placeholder="finanshels"
                required
              />
              <Button type="submit" variant="primary" size="lg" fullWidth>
                Continue
              </Button>
            </Stack>
          </form>
        </Card>
      </Container>
    </main>
  );
}
