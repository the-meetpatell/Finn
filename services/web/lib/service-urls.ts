export const SERVICE_URLS = {
  identity: process.env['IDENTITY_URL'] ?? 'http://localhost:8081',
  audit: process.env['AUDIT_URL'] ?? 'http://localhost:8083',
  cfo: process.env['CFO_URL'] ?? 'http://localhost:8086',
};
