export function matchesTransactionSearch(transaction, student, searchTerm) {
  const term = String(searchTerm || '').trim().toLocaleLowerCase('id-ID');
  if (!term) return true;
  return [transaction?.transactionNumber, transaction?.batchId, student?.name, student?.nis, transaction?.recordedBy]
    .some((value) => String(value || '').toLocaleLowerCase('id-ID').includes(term));
}
