const FMT_AED = new Intl.NumberFormat('en-AE', {
  style: 'currency',
  currency: 'AED',
  maximumFractionDigits: 2,
});
export const fmtAedMinor = (minor: number): string => FMT_AED.format(minor / 100);
export const fmtDateTime = (iso: string): string =>
  new Date(iso).toLocaleString('en-AE', { dateStyle: 'medium', timeStyle: 'short' });
