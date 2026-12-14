export function createRapelInvoices(current, { studentId, periods, makeId }) {
  const student = current.students.find((item) => item.id === studentId);
  if (!student || student.status !== 'Aktif' || !Array.isArray(periods) || !periods.length) {
    return { data: current, created: [], duplicates: [], missingTariff: [] };
  }

  const uniquePeriods = [...new Map(periods.map(({ month, year }) => [`${month}-${year}`, { month, year }])).values()];
  if (uniquePeriods.some(({ month, year }) => !Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year))) {
    return { data: current, created: [], duplicates: [], missingTariff: [] };
  }

  const invoices = [];
  const duplicates = [];
  const missingTariff = [];
  uniquePeriods.forEach(({ month, year }) => {
    const exists = current.invoices.some((invoice) => invoice.studentId === student.id && invoice.month === month && invoice.year === year);
    if (exists) { duplicates.push({ month, year }); return; }
    const academicStart = month >= 7 ? year : year - 1;
    const schoolYear = `${academicStart}/${academicStart + 1}`;
    const tariff = current.sppTariffs.find((item) => item.schoolYear === schoolYear && (item.scheme || 'Reguler') === (student.paymentScheme || 'Reguler'));
    if (!tariff) { missingTariff.push({ month, year }); return; }
    invoices.push({
      id: makeId('invoice'), studentId: student.id, month, year,
      schoolYear: tariff.schoolYear, amount: tariff.amount, paidAmount: 0, status: 'unpaid',
    });
  });

  return {
    data: invoices.length ? { ...current, invoices: [...current.invoices, ...invoices] } : current,
    created: invoices,
    duplicates,
    missingTariff,
  };
}
