import test from 'node:test';
import assert from 'node:assert/strict';
import { clearPaymentIdempotencyKey, getOrCreatePaymentIdempotencyKey } from '../src/utils/paymentIdempotency.js';

function memoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

test('payment retry reuses a persisted idempotency key for the same ordinary or rapel request', async () => {
  const storage = memoryStorage();
  const payment = { payments: [{ invoiceId: 'inv-1', amount: 25000 }], date: '2026-12-27', method: 'Tunai' };
  const first = await getOrCreatePaymentIdempotencyKey(payment, storage);
  const afterReload = await getOrCreatePaymentIdempotencyKey(payment, storage);
  assert.equal(first.idempotencyKey, afterReload.idempotencyKey);
  assert.match(first.idempotencyKey, /^[A-Za-z0-9_-]{16,64}$/);

  const rapel = { payments: [{ invoiceId: 'inv-1', amount: 25000 }, { invoiceId: 'inv-2', amount: 25000 }], date: '2026-12-27', method: 'Tunai' };
  const batchFirst = await getOrCreatePaymentIdempotencyKey(rapel, storage);
  const batchRetry = await getOrCreatePaymentIdempotencyKey(rapel, storage);
  assert.equal(batchFirst.idempotencyKey, batchRetry.idempotencyKey);
  assert.notEqual(batchFirst.idempotencyKey, first.idempotencyKey);
});

test('a different payment gets a different key and a confirmed request can be cleared', async () => {
  const storage = memoryStorage();
  const base = { payments: [{ invoiceId: 'inv-1', amount: 10000 }], date: '2026-12-27', method: 'Tunai' };
  const first = await getOrCreatePaymentIdempotencyKey(base, storage);
  const different = await getOrCreatePaymentIdempotencyKey({ ...base, payments: [{ invoiceId: 'inv-1', amount: 11000 }] }, storage);
  assert.notEqual(first.idempotencyKey, different.idempotencyKey);
  clearPaymentIdempotencyKey(first.storageKey, storage);
  const nextIntent = await getOrCreatePaymentIdempotencyKey(base, storage);
  assert.notEqual(nextIntent.idempotencyKey, first.idempotencyKey);
});
