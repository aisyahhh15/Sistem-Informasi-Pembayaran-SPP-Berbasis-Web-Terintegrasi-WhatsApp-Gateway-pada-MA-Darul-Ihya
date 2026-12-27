const memoryKeys = new Map();
const STORAGE_PREFIX = 'ma-darul-ihya:payment-idempotency:';

function browserStorage() {
  try { return globalThis.localStorage || null; } catch { return null; }
}

async function fingerprint(payload) {
  const normalized = {
    payments: payload.payments.map(({ invoiceId, amount }) => ({ invoiceId: String(invoiceId), amount: Number(amount) })),
    date: String(payload.date),
    method: String(payload.method || 'Tunai'),
  };
  const bytes = new TextEncoder().encode(JSON.stringify(normalized));
  if (!globalThis.crypto?.subtle) throw new Error('Browser tidak mendukung pengamanan kunci pembayaran.');
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((value) => value.toString(16).padStart(2, '0')).join('');
}

export async function getOrCreatePaymentIdempotencyKey(payload, storage = browserStorage()) {
  const storageKey = `${STORAGE_PREFIX}${await fingerprint(payload)}`;
  let idempotencyKey = storage?.getItem(storageKey) || memoryKeys.get(storageKey);
  if (!idempotencyKey) {
    idempotencyKey = globalThis.crypto.randomUUID();
    try { storage?.setItem(storageKey, idempotencyKey); } catch { memoryKeys.set(storageKey, idempotencyKey); }
  }
  return { idempotencyKey, storageKey };
}

export function clearPaymentIdempotencyKey(storageKey, storage = browserStorage()) {
  try { storage?.removeItem(storageKey); } catch { /* In-memory fallback is also removed below. */ }
  memoryKeys.delete(storageKey);
}
