export function displayTransactionNumber(transaction) {
  return transaction?.transactionNumber || 'Nomor transaksi belum tersedia';
}

export function displayTransactionNumbers(transaction) {
  if (Array.isArray(transaction?.transactionNumbers) && transaction.transactionNumbers.length) {
    return transaction.transactionNumbers.join(', ');
  }
  return displayTransactionNumber(transaction);
}
