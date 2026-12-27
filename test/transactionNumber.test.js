import test from 'node:test';
import assert from 'node:assert/strict';
import { displayTransactionNumber, displayTransactionNumbers } from '../src/utils/transactionNumber.js';
import { matchesTransactionSearch } from '../src/utils/transactionSearch.js';

test('transaction display uses the backend monthly number, never the UUID', () => {
  assert.equal(displayTransactionNumber({ id: 'TRX-uuid-internal', transactionNumber: 'TRX-202612-001' }), 'TRX-202612-001');
});

test('transaction display does not expose an internal ID when the API field is missing', () => {
  assert.equal(displayTransactionNumber({ id: 'TRX-02ad369e-d627-44d5-8d8c-99cf7fcb1e63' }), 'Nomor transaksi belum tersedia');
});

test('rapel receipt lists all backend-assigned short transaction numbers', () => {
  assert.equal(displayTransactionNumbers({ transactionNumbers: ['TRX-202612-004', 'TRX-202612-005'] }), 'TRX-202612-004, TRX-202612-005');
});

test('history search matches the short transaction number', () => {
  assert.equal(matchesTransactionSearch({ transactionNumber: 'TRX-202612-014' }, {}, '202612-014'), true);
  assert.equal(matchesTransactionSearch({ id: 'TRX-uuid-internal' }, {}, 'uuid-internal'), false);
});
