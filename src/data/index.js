export const PAYMENT_SCHEMES = ['Reguler', 'Bantuan Yatim', 'Beasiswa PIP'];
export const PAYMENT_METHODS = ['Tunai', 'Transfer Bank', 'QRIS'];

export function getCurrentPeriod() {
  const date = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric', month: '2-digit', timeZone: 'Asia/Jakarta',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    month: Number(values.month),
    year: Number(values.year),
    label: new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }).format(date),
  };
}
