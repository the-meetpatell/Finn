import type { NextConfig } from 'next';

const config: NextConfig = {
  // Server Components only by default; client components must opt-in with "use client".
  reactStrictMode: true,
  // The web client talks to backend services via env vars.
  env: {
    NEXT_PUBLIC_APP_NAME: 'Finn',
  },
};
export default config;
