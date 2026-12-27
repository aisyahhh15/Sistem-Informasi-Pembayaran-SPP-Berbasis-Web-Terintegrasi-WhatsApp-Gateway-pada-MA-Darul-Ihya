import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  ArrowRight, Banknote, CalendarPlus, CheckCircle2, ChevronRight,
  Info, Landmark, MessageCircle, ReceiptText, Search, Users,
} from 'lucide-react';
import PaymentReceipt from '../components/ui/PaymentReceipt';
import Feedback from '../components/ui/Feedback';
import { useToast } from '../components/ui/ToastProvider';
import { useData } from '../app/DataProvider';
import { getCurrentPeriod } from '../data';
import {
  formatDate, formatPeriod, formatRupiah, getInvoiceBalance,
  getInvoicePaidAmount,
} from '../utils/formatters';
import { displayTransactionNumber, displayTransactionNumbers } from '../utils/transactionNumber';
import { getOrCreatePaymentIdempotencyKey } from '../utils/paymentIdempotency';
import './Payments.css';

const MONTH_OPTIONS = [
  { value: 1, label: 'Januari' },
  { value: 2, label: 'Februari' },
  { value: 3, label: 'Maret' },
  { value: 4, label: 'April' },
  { value: 5, label: 'Mei' },
  { value: 6, label: 'Juni' },
  { value: 7, label: 'Juli' },
  { value: 8, label: 'Agustus' },
  { value: 9, label: 'September' },
  { value: 10, label: 'Oktober' },
  { value: 11, label: 'November' },
  { value: 12, label: 'Desember' },
];

const getSchoolYearForPeriod = (month, year) => {
  const start = month >= 7 ? year : year - 1;
  return `${start}/${start + 1}`;
};

const getTodayIso = () => {
  const today = new Date();
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  return today.toISOString().slice(0, 10);
};

export default function Payments() {
  const { data, adminProfile, refreshAdminData, ensureInvoicesForPeriod, addRapelInvoices, recordRapelPayment } = useData();
  const toast = useToast();
  const location = useLocation();
  const currentPeriod = getCurrentPeriod();
  const requestedStudentId = location.state?.studentId;
  const initialInvoice = data.invoices.find((invoice) => invoice.studentId === requestedStudentId && getInvoiceBalance(invoice) > 0)
    || data.invoices.find((invoice) => getInvoiceBalance(invoice) > 0);
  const initialStudentInvoices = data.invoices.filter((invoice) => invoice.studentId === initialInvoice?.studentId && getInvoiceBalance(invoice) > 0);
  const [studentId, setStudentId] = useState(initialInvoice?.studentId || '');
  const [selectedInvoiceIds, setSelectedInvoiceIds] = useState(() => initialStudentInvoices.map((invoice) => invoice.id));
  const [studentQuery, setStudentQuery] = useState('');
  const [showStudentResults, setShowStudentResults] = useState(false);
  const [amount, setAmount] = useState('');
  const [cashReceived, setCashReceived] = useState('');
  const [date, setDate] = useState(getTodayIso);
  const [method, setMethod] = useState(adminProfile.defaultPaymentMethod || 'Tunai');
  useEffect(() => { refreshAdminData().catch(() => {}); }, []);
  useEffect(() => {
    const accepted = adminProfile.acceptedPaymentMethods || ['Tunai', 'Transfer Bank'];
    if (!accepted.includes(method)) setMethod(accepted.includes(adminProfile.defaultPaymentMethod) ? adminProfile.defaultPaymentMethod : accepted[0]);
  }, [adminProfile.acceptedPaymentMethods, adminProfile.defaultPaymentMethod, method]);

  // Separate calendar month & year selectors for bulk invoice creation
  const [periodMonth, setPeriodMonth] = useState(currentPeriod.month);
  const [periodYear, setPeriodYear] = useState(String(currentPeriod.year));
  const [confirmGenerate, setConfirmGenerate] = useState(false);
  const [generatingInvoices, setGeneratingInvoices] = useState(false);
  const generateRef = useRef(false);

  const [confirmation, setConfirmation] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [feedbackTone, setFeedbackTone] = useState('success');
  const [receipt, setReceipt] = useState(null);
  const [transactionMode, setTransactionMode] = useState('payment');
  const [rapelYear, setRapelYear] = useState(String(currentPeriod.year));
  const [rapelMonths, setRapelMonths] = useState([]);
  const [rapelSaving, setRapelSaving] = useState(false);
  const rapelSavingRef = useRef(false);
  const [paymentSaving, setPaymentSaving] = useState(false);
  const paymentSavingRef = useRef(false);

  const studentById = useMemo(() => Object.fromEntries(data.students.map((student) => [student.id, student])), [data.students]);
  const classById = useMemo(() => Object.fromEntries(data.classes.map((klass) => [klass.id, klass.name])), [data.classes]);
  const invoicesForStudent = useMemo(
    () => data.invoices
      .filter((invoice) => invoice.studentId === studentId && getInvoiceBalance(invoice) > 0)
      .sort((first, second) => first.year - second.year || first.month - second.month),
    [data.invoices, studentId],
  );
  const selectedInvoices = useMemo(
    () => invoicesForStudent.filter((invoice) => selectedInvoiceIds.includes(invoice.id)),
    [invoicesForStudent, selectedInvoiceIds],
  );
  const selectedTotal = selectedInvoices.reduce((sum, invoice) => sum + getInvoiceBalance(invoice), 0);
  const openInvoiceTotal = invoicesForStudent.reduce((sum, invoice) => sum + invoice.amount, 0);
  const allocatedToOpenInvoices = invoicesForStudent.reduce((sum, invoice) => sum + getInvoicePaidAmount(invoice), 0);
  const outstandingTotal = invoicesForStudent.reduce((sum, invoice) => sum + getInvoiceBalance(invoice), 0);
  const selectedStudent = studentById[studentId];

  const numericAmount = /^\d+$/.test(String(amount).trim()) ? Number(String(amount).trim()) : 0;
  const allocationPreview = useMemo(() => {
    let remaining = numericAmount;
    if (!remaining || !selectedInvoices.length) return [];
    return selectedInvoices.map((invoice) => {
      const invBalance = getInvoiceBalance(invoice);
      const allocated = Math.min(invBalance, remaining);
      remaining -= allocated;
      return {
        invoiceId: invoice.id,
        period: formatPeriod(invoice.month, invoice.year),
        balanceBefore: invBalance,
        allocated,
        balanceAfter: Math.max(0, invBalance - allocated),
      };
    }).filter((item) => item.allocated > 0);
  }, [selectedInvoices, numericAmount]);

  const parsedPeriodYear = /^\d{4}$/.test(periodYear.trim()) ? Number(periodYear.trim()) : NaN;
  const isPeriodValid = Number.isInteger(periodMonth) && periodMonth >= 1 && periodMonth <= 12
    && Number.isInteger(parsedPeriodYear) && parsedPeriodYear >= 2000 && parsedPeriodYear <= 2100;
  const selectedSchoolYear = isPeriodValid ? getSchoolYearForPeriod(periodMonth, parsedPeriodYear) : '-';
  const selectedPeriodLabel = isPeriodValid ? formatPeriod(periodMonth, parsedPeriodYear) : 'Periode tidak valid';
  const activeStudentsCount = data.students.filter((student) => student.status === 'Aktif').length;

  const rapelRows = rapelMonths.map((month) => {
    const year = Number(rapelYear);
    const invoice = data.invoices.find((item) => item.studentId === studentId && item.month === month && item.year === year);
    const schoolYear = getSchoolYearForPeriod(month, year);
    const tariff = data.sppTariffs.find((item) => item.schoolYear === schoolYear
      && item.status === 'Aktif'
      && (item.scheme || 'Reguler') === (selectedStudent?.paymentScheme || 'Reguler'));
    return { month, year, invoice, tariff };
  }).sort((first, second) => first.month - second.month);
  const rapelAvailableRows = rapelRows.filter((row) => !row.invoice && row.tariff);
  const rapelTotal = rapelAvailableRows.reduce((sum, row) => sum + row.tariff.amount, 0);
  const monthKey = `${currentPeriod.year}-${String(currentPeriod.month).padStart(2, '0')}`;
  const thisMonthTransactions = data.transactions.filter((transaction) => transaction.date?.startsWith(monthKey));
  const monthlyRevenue = thisMonthTransactions.reduce((total, transaction) => total + transaction.amount, 0);
  const latestTransactions = [...data.transactions].sort((first, second) => second.date.localeCompare(first.date)).slice(0, 5);
  const matchingStudents = data.students.filter((student) => {
    const term = studentQuery.trim().toLocaleLowerCase('id-ID');
    return !term || student.name.toLocaleLowerCase('id-ID').includes(term) || student.nis.toLocaleLowerCase('id-ID').includes(term);
  }).slice(0, 8);

  const openGenerateConfirm = () => {
    if (!isPeriodValid) {
      setFeedbackTone('error');
      setFeedback('Pilih bulan (Januari–Desember) dan masukkan tahun kalender yang valid (2000–2100).');
      return;
    }
    setFeedback('');
    setConfirmGenerate(true);
  };

  const handleConfirmGenerateInvoices = async () => {
    if (!isPeriodValid || generateRef.current) return;
    generateRef.current = true;
    setGeneratingInvoices(true);
    try {
      const result = await ensureInvoicesForPeriod({ month: periodMonth, year: parsedPeriodYear });
      setConfirmGenerate(false);
      const parts = [];
      parts.push(`${result.created} tagihan baru dibuat untuk periode ${selectedPeriodLabel} (tarif T.A. ${result.schoolYear})`);
      if (result.skipped) parts.push(`${result.skipped} siswa dilewati karena sudah memiliki tagihan`);
      if (result.missingTariff) parts.push(`${result.missingTariff} siswa dilewati karena tarif T.A. ${result.schoolYear} belum tersedia`);
      const msg = `${parts.join('; ')}.`;
      setFeedbackTone(result.missingTariff ? 'warning' : 'success');
      setFeedback(msg);
      if (result.missingTariff) toast.warning(msg);
      else if (result.created > 0) toast.success(msg);
      else toast.info(msg);
    } catch (cause) {
      setConfirmGenerate(false);
      setFeedbackTone('error');
      setFeedback(cause.message);
      toast.error(cause.message);
    } finally {
      generateRef.current = false;
      setGeneratingInvoices(false);
    }
  };

  const chooseStudent = (nextStudentId) => {
    setStudentId(nextStudentId);
    const nextOpenIds = data.invoices
      .filter((invoice) => invoice.studentId === nextStudentId && getInvoiceBalance(invoice) > 0)
      .map((invoice) => invoice.id);
    setSelectedInvoiceIds(nextOpenIds);
    setStudentQuery('');
    setShowStudentResults(false);
    setAmount('');
    setCashReceived('');
    setConfirmation(false);
    setFeedback('');
  };

  const toggleInvoiceSelection = (nextInvoiceId) => {
    setSelectedInvoiceIds((current) => (current.includes(nextInvoiceId)
      ? current.filter((id) => id !== nextInvoiceId)
      : [...current, nextInvoiceId]));
    setAmount('');
    setCashReceived('');
    setConfirmation(false);
    setFeedback('');
  };

  const toggleAllInvoices = () => {
    const next = selectedInvoiceIds.length === invoicesForStudent.length
      ? []
      : invoicesForStudent.map((invoice) => invoice.id);
    setSelectedInvoiceIds(next);
    setAmount('');
    setCashReceived('');
    setConfirmation(false);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const rawAmount = String(amount).trim();
    const parsedAmount = /^\d+$/.test(rawAmount) ? Number(rawAmount) : NaN;
    if (!selectedInvoices.length) { setFeedbackTone('error'); setFeedback('Pilih satu atau beberapa bulan tunggakan.'); return; }
    if (!Number.isSafeInteger(parsedAmount) || parsedAmount <= 0) { setFeedbackTone('error'); setFeedback('Jumlah pembayaran harus berupa bilangan bulat Rupiah positif.'); return; }
    if (parsedAmount > selectedTotal) { setFeedbackTone('error'); setFeedback(`Jumlah pembayaran melebihi total bulan terpilih ${formatRupiah(selectedTotal)}.`); return; }
    if (method === 'Tunai' && cashReceived !== '') {
      const parsedCash = /^\d+$/.test(String(cashReceived).trim()) ? Number(String(cashReceived).trim()) : NaN;
      if (!Number.isSafeInteger(parsedCash) || parsedCash < parsedAmount) {
        setFeedbackTone('error');
        setFeedback('Uang diterima harus berupa bilangan bulat Rupiah dan tidak boleh kurang dari jumlah pembayaran.');
        return;
      }
    }
    if (!date) { setFeedbackTone('error'); setFeedback('Tanggal pembayaran wajib diisi.'); return; }
    setFeedbackTone('success');
    setFeedback('');
    setConfirmation(true);
  };

  const confirmPayment = async () => {
    if (!selectedInvoices.length || paymentSavingRef.current) return;
    paymentSavingRef.current = true;
    setPaymentSaving(true);
    const parsedAmount = Number(String(amount).trim());
    let remaining = parsedAmount;
    const payments = selectedInvoices.map((invoice) => {
      const installment = Math.min(getInvoiceBalance(invoice), remaining);
      remaining -= installment;
      return { invoiceId: invoice.id, amount: installment };
    }).filter((payment) => payment.amount > 0);
    let transactionRecords;
    try {
      const idempotency = await getOrCreatePaymentIdempotencyKey({ payments, date, method });
      transactionRecords = await recordRapelPayment({ payments, date, method, idempotency });
    } catch (cause) {
      paymentSavingRef.current = false;
      setPaymentSaving(false);
      setConfirmation(false);
      setFeedbackTone('error');
      setFeedback(cause.message);
      toast.error(cause.message);
      return;
    }
    paymentSavingRef.current = false;
    setPaymentSaving(false);
    if (!transactionRecords || !transactionRecords.length) {
      const msg = 'Pembayaran tidak tersimpan. Tagihan mungkin sudah berubah; periksa kembali sisa tagihan.';
      setConfirmation(false);
      setFeedbackTone('error');
      setFeedback(msg);
      toast.error(msg);
      return;
    }
    const firstTransaction = transactionRecords[0];
    const transactionId = firstTransaction.id;
    const firstPayment = payments[0];
    const invoice = selectedInvoices.find((item) => item.id === firstPayment.invoiceId);
    const paidAmount = getInvoicePaidAmount(invoice) + firstPayment.amount;
    const balanceBefore = outstandingTotal;
    const balanceAfter = Math.max(0, outstandingTotal - parsedAmount);
    const updatedInvoice = { ...invoice, paidAmount, status: paidAmount >= invoice.amount ? 'paid' : 'partial' };
    const breakdown = payments.map((payment) => {
      const targetInv = data.invoices.find((item) => item.id === payment.invoiceId);
      return {
        period: targetInv ? formatPeriod(targetInv.month, targetInv.year) : payment.invoiceId,
        amount: payment.amount,
      };
    });
    const transaction = {
      id: transactionId,
      transactionNumber: firstTransaction.transactionNumber,
      transactionNumbers: transactionRecords.map((item) => item.transactionNumber),
      invoiceId: invoice.id,
      studentId,
      amount: parsedAmount,
      date,
      method,
      status: 'Berhasil',
      balanceBefore,
      balanceAfter,
      recordedBy: adminProfile.name,
      rapelPeriods: breakdown.map((item) => item.period),
      rapelBreakdown: breakdown,
    };
    const msg = transactionMode === 'rapel'
      ? `Pembayaran rapel ${payments.length} bulan berhasil disimpan. No. transaksi ${displayTransactionNumbers(transaction)}.`
      : `Pembayaran ${payments.length} bulan berhasil disimpan. No. transaksi ${displayTransactionNumbers(transaction)}.`;
    setReceipt({ transaction, invoice: updatedInvoice, student: selectedStudent, className: classById[selectedStudent?.classId] });
    setConfirmation(false);
    setFeedbackTone('success');
    setFeedback(`${msg} WhatsApp tidak dikirim otomatis.`);
    toast.success(msg);
    setAmount('');
    setCashReceived('');
  };

  const saveRapelInvoices = async () => {
    if (rapelSavingRef.current) return;
    if (!selectedStudent) { setFeedbackTone('error'); setFeedback('Pilih satu siswa sebelum menambahkan rapel.'); return; }
    if (!rapelRows.length) { setFeedbackTone('error'); setFeedback('Pilih setidaknya satu bulan untuk ditambahkan.'); return; }
    if (!rapelAvailableRows.length) {
      setFeedbackTone('error');
      setFeedback(rapelRows.some((row) => row.invoice)
        ? 'Semua bulan terpilih sudah memiliki tagihan. Tidak ada tagihan baru yang disimpan.'
        : 'Tarif SPP aktif untuk tahun ajaran ini belum tersedia. Tidak ada tagihan baru yang disimpan.');
      return;
    }
    rapelSavingRef.current = true;
    setRapelSaving(true);
    let result;
    try { result = await addRapelInvoices({ studentId: selectedStudent.id, periods: rapelAvailableRows.map(({ month, year }) => ({ month, year })) }); }
    catch (cause) { setFeedbackTone('error'); setFeedback(cause.message); toast.error(cause.message); rapelSavingRef.current = false; setRapelSaving(false); return; }
    rapelSavingRef.current = false;
    setRapelSaving(false);
    if (!result.created.length) {
      const msg = 'Tidak ada tagihan yang ditambahkan. Periksa duplikasi bulan atau konfigurasi tarif.';
      setFeedbackTone('error');
      setFeedback(msg);
      toast.warning(msg);
      return;
    }
    const addedPeriods = result.created.map((invoice) => formatPeriod(invoice.month, invoice.year)).join(', ');
    const notes = [];
    const skippedDuplicates = [...rapelRows.filter((row) => row.invoice), ...result.duplicates];
    if (skippedDuplicates.length) notes.push(`${skippedDuplicates.length} bulan dilewati karena tagihan sudah ada`);
    if (result.missingTariff.length) notes.push(`${result.missingTariff.length} bulan dilewati karena tarif belum tersedia`);
    const msg = `${result.created.length} tagihan untuk ${selectedStudent.name} berhasil ditambahkan (${addedPeriods}).${notes.length ? ` ${notes.join('; ')}.` : ''}`;
    setFeedbackTone(notes.length ? 'warning' : 'success');
    setFeedback(msg);
    if (notes.length) toast.warning(msg);
    else toast.success(msg);
    setRapelMonths([]);
  };

  const showTransactionReceipt = (transaction) => {
    const invoice = data.invoices.find((item) => item.id === transaction.invoiceId);
    const student = studentById[transaction.studentId];
    if (!invoice || !student) {
      setFeedbackTone('error');
      setFeedback('Bukti tidak tersedia karena data transaksi terkait sudah tidak ada.');
      return;
    }
    setReceipt({
      transaction: {
        ...transaction,
        balanceAfter: getInvoiceBalance(invoice),
        balanceBefore: getInvoiceBalance(invoice) + Number(transaction.amount || 0),
      },
      invoice,
      student,
      className: classById[student.classId],
    });
  };

  const acceptedMethods = adminProfile.acceptedPaymentMethods || ['Tunai', 'Transfer Bank'];
  const renderPaymentForm = ({ isRapelMode = false } = {}) => (
    <form className="cashier-payment-form" onSubmit={handleSubmit}>
      {invoicesForStudent.length > 0 ? <>
        <div className="cashier-settlement-summary">
          <div><span>Jumlah bulan dipilih</span><strong>{selectedInvoices.length} bulan</strong></div>
          <div><span>Total sisa tagihan terpilih</span><strong>{formatRupiah(selectedTotal)}</strong></div>
          <div><span>Sudah dibayar sebelumnya</span><strong>{formatRupiah(allocatedToOpenInvoices)}</strong></div>
          <div><span>Total tunggakan siswa</span><strong>{formatRupiah(outstandingTotal)} ({invoicesForStudent.length} bulan)</strong></div>
        </div>
        {selectedInvoices.length > 0 ? <>
          <div className="cashier-selected-period">
            <span>{isRapelMode ? 'Pembayaran Rapel' : 'Periode dipilih'} ({selectedInvoices.length} bulan)</span>
            <button type="button" className="cashier-fill-full-btn" onClick={() => setAmount(String(selectedTotal))}>Isi Penuh</button>
          </div>
          <label className="cashier-field">
            <span>{isRapelMode ? 'Nominal pembayaran rapel' : 'Jumlah pembayaran'}</span>
            <div className="cashier-money-input">
              <span>Rp</span>
              <input
                aria-label={isRapelMode ? 'Nominal pembayaran rapel' : 'Jumlah pembayaran'}
                type="number"
                inputMode="numeric"
                min="1"
                max={selectedTotal}
                step="1"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                placeholder="Masukkan nominal"
                required
              />
            </div>
            {numericAmount > 0 && <small className="field-rupiah-preview">Terbaca: <strong>{formatRupiah(numericAmount)}</strong></small>}
            <small>Dialokasikan berurutan sesuai urutan bulan terpilih, maksimal {formatRupiah(selectedTotal)}. Pembayaran sebagian diperbolehkan.</small>
          </label>
          <label className="cashier-field"><span>Tanggal pembayaran</span><input type="date" value={date} onChange={(event) => setDate(event.target.value)} required /></label>
          {method === 'Tunai' && (
            <label className="cashier-field">
              <span>Uang diterima (opsional)</span>
              <div className="cashier-money-input">
                <span>Rp</span>
                <input
                  aria-label="Uang diterima dari wali"
                  type="number"
                  inputMode="numeric"
                  min={numericAmount > 0 ? numericAmount : 0}
                  step="1"
                  value={cashReceived}
                  onChange={(event) => setCashReceived(event.target.value)}
                  placeholder="Masukkan uang dari wali"
                />
              </div>
              {cashReceived !== '' && /^\d+$/.test(String(cashReceived).trim()) && Number(cashReceived) > 0 && (
                <small className="field-rupiah-preview">Terbaca: <strong>{formatRupiah(Number(cashReceived))}</strong></small>
              )}
              <small>Hanya menghitung kembalian; nominal tercatat tetap sebesar jumlah pembayaran.</small>
            </label>
          )}
          <fieldset className="cashier-method-fieldset">
            <legend>Metode pembayaran</legend>
            <div className="cashier-method-options">
              {acceptedMethods.map((label) => (
                <label className={`cashier-method-option${method === label ? ' selected' : ''}`} key={label}>
                  <input type="radio" name={isRapelMode ? 'rapelPaymentMethod' : 'paymentMethod'} value={label} checked={method === label} onChange={() => setMethod(label)} />
                  {label === 'Tunai' ? <Banknote size={17} /> : <Landmark size={17} />}
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {allocationPreview.length > 0 && (
            <div className="cashier-allocation-preview" aria-live="polite">
              <strong>Pratinjau alokasi berurutan</strong>
              {allocationPreview.map((row) => (
                <div key={row.invoiceId} className="cashier-allocation-row">
                  <span>{row.period}</span>
                  <strong>{formatRupiah(row.allocated)}</strong>
                  <small>{row.balanceAfter === 0 ? 'Lunas' : `Sisa ${formatRupiah(row.balanceAfter)}`}</small>
                </div>
              ))}
            </div>
          )}

          <div className="cashier-total-box">
            <span>Jumlah pembayaran</span>
            <strong>{numericAmount > 0 ? formatRupiah(numericAmount) : formatRupiah(0)}</strong>
            <small>Sisa tunggakan setelah pembayaran: {formatRupiah(Math.max(0, outstandingTotal - numericAmount))}</small>
          </div>
          {method === 'Tunai' && /^\d+$/.test(String(cashReceived).trim()) && Number(cashReceived) >= numericAmount && numericAmount > 0 && (
            <div className="cashier-change-box"><span>Kembalian</span><strong>{formatRupiah(Number(cashReceived) - numericAmount)}</strong></div>
          )}
          <div className="cashier-wa-simulation"><MessageCircle size={16} /><span>Notifikasi WhatsApp tidak dikirim otomatis. Pengiriman memerlukan konfirmasi terpisah.</span></div>
          <button className="button button-primary cashier-submit" type="submit" disabled={paymentSaving}>Tinjau pembayaran <ChevronRight size={17} /></button>
        </> : (
          <div className="cashier-no-invoice"><Info size={20} /><strong>Pilih bulan tunggakan</strong><span>Centang minimal satu bulan tagihan belum lunas untuk melanjutkan pembayaran.</span></div>
        )}
      </> : (
        <div className="cashier-no-invoice"><Info size={20} /><strong>Tidak ada tagihan terbuka</strong><span>Pilih siswa dengan tagihan belum lunas untuk melanjutkan transaksi.</span></div>
      )}
    </form>
  );

  return (
    <div className="cashier-page">
      <header className="cashier-heading">
        <div>
          <div className="cashier-title-row">
            <h1>Transaksi Pembayaran SPP</h1>
            <span className="cashier-demo-badge"><span />Database</span>
          </div>
          <p>Buat tagihan periode bulanan, catat pembayaran SPP atau rapel langsung, dan terbitkan bukti resmi.</p>
        </div>
        <div className="cashier-stats">
          <div className="cashier-stat"><span>Periode ringkasan</span><strong>{currentPeriod.label}</strong></div>
          <div className="cashier-stat cashier-stat-highlight"><span>Penerimaan periode</span><strong>{formatRupiah(monthlyRevenue)} <small>({thisMonthTransactions.length} transaksi)</small></strong></div>
        </div>
      </header>

      <Feedback message={feedback} tone={feedbackTone} />

      <div className="cashier-mode-switch" role="group" aria-label="Jenis transaksi pembayaran">
        <button type="button" aria-pressed={transactionMode === 'payment'} className={transactionMode === 'payment' ? 'is-active' : ''} onClick={() => { setTransactionMode('payment'); setFeedback(''); }}>Pembayaran SPP</button>
        <button type="button" aria-pressed={transactionMode === 'rapel'} className={transactionMode === 'rapel' ? 'is-active' : ''} onClick={() => { setTransactionMode('rapel'); setFeedback(''); }}>Rapel SPP</button>
      </div>

      <div className={`cashier-workspace${transactionMode === 'rapel' ? ' is-rapel' : ''}`}>
        <div className="cashier-primary-column">
          {transactionMode === 'payment' && (
            <section className="cashier-period-card" aria-labelledby="cashier-period-title">
              <div className="cashier-period-copy">
                <h2 id="cashier-period-title">Buat tagihan periode bulanan</h2>
                <p>Pilih bulan dan tahun kalender secara terpisah. Tarif tetap mengikuti tahun ajaran dan skema siswa aktif.</p>
                <span className="cashier-period-badge">Periode: <strong>{selectedPeriodLabel}</strong> · Tarif T.A. <strong>{selectedSchoolYear}</strong></span>
              </div>
              <div className="cashier-period-controls">
                <label className="cashier-field">
                  <span>Bulan tagihan</span>
                  <select aria-label="Bulan tagihan" value={periodMonth} onChange={(event) => setPeriodMonth(Number(event.target.value))}>
                    {MONTH_OPTIONS.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                  </select>
                </label>
                <label className="cashier-field">
                  <span>Tahun kalender</span>
                  <input aria-label="Tahun kalender tagihan" type="number" inputMode="numeric" min="2000" max="2100" step="1" value={periodYear} onChange={(event) => setPeriodYear(event.target.value)} />
                </label>
                <button type="button" className="button button-primary cashier-generate-btn" disabled={!isPeriodValid || generatingInvoices} onClick={openGenerateConfirm}>
                  <CalendarPlus size={16} /> Buat Tagihan
                </button>
              </div>
            </section>
          )}

          <section className="cashier-lookup-card">
            <label className="cashier-searchbox">
              <Search size={19} aria-hidden="true" />
              <input
                aria-label="Cari siswa dengan nama atau NIS"
                placeholder="Cari NIS atau nama siswa..."
                value={studentQuery}
                onFocus={() => setShowStudentResults(true)}
                onChange={(event) => { setStudentQuery(event.target.value); setShowStudentResults(true); }}
              />
            </label>
            <div className="cashier-search-hint">
              <span>{transactionMode === 'rapel' ? 'Pilih siswa untuk membayar beberapa bulan tunggakan sekaligus atau menambahkan tagihan rapel baru.' : 'Cari siswa terdaftar untuk melihat seluruh tagihan terbuka.'}</span>
            </div>
            {showStudentResults && <div className="cashier-student-results" role="listbox" aria-label="Hasil pencarian siswa">
              {matchingStudents.map((student) => (
                <button className="cashier-student-result" type="button" key={student.id} onClick={() => chooseStudent(student.id)}>
                  <span className="cashier-result-avatar">{student.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span>
                  <span><strong>{student.name}</strong><small>NIS {student.nis} · {classById[student.classId] || 'Kelas belum tersedia'}</small></span>
                  <ChevronRight size={16} />
                </button>
              ))}
              {!matchingStudents.length && <p className="cashier-no-results">Tidak ada siswa yang cocok dengan pencarian.</p>}
              <button type="button" className="cashier-close-results" onClick={() => setShowStudentResults(false)}>Tutup hasil</button>
            </div>}
          </section>

          <section className="cashier-student-card">
            <div className="cashier-student-card-header">
              <div><Users size={17} /><strong>Data siswa terpilih</strong></div>
              {selectedStudent && <span className="cashier-active-label"><CheckCircle2 size={13} />{selectedStudent.status}</span>}
            </div>
            {selectedStudent ? <div className="cashier-student-info">
              <div className="cashier-person-main">
                <div className="cashier-person-avatar">{selectedStudent.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</div>
                <div className="cashier-person-name">
                  <strong>{selectedStudent.name}{invoicesForStudent.length >= 3 && <span className="cashier-critical-badge">Tunggakan {invoicesForStudent.length} bulan</span>}</strong>
                  <span>{selectedStudent.nis} · {classById[selectedStudent.classId] || 'Kelas belum tersedia'} · Skema {selectedStudent.paymentScheme || 'Reguler'}</span>
                </div>
              </div>
              <div className="cashier-identity-grid">
                <div><span>NIS</span><strong>{selectedStudent.nis}</strong></div>
                <div><span>Kelas</span><strong>{classById[selectedStudent.classId] || 'Kelas belum tersedia'}</strong></div>
                <div><span>Skema pembayaran</span><strong>{selectedStudent.paymentScheme || 'Reguler'}</strong></div>
                <div><span>WhatsApp orang tua</span><strong>{selectedStudent.parentWhatsapp || 'Belum tersedia'}</strong></div>
              </div>
            </div> : <div className="cashier-student-empty">Cari dan pilih siswa untuk melihat tagihannya.</div>}
          </section>

          {transactionMode === 'rapel' && (
            <section className="cashier-rapel-pay-card" aria-labelledby="rapel-pay-title">
              <div className="cashier-section-heading">
                <div><h2 id="rapel-pay-title">Pembayaran Rapel SPP Langsung</h2><p>Pilih satu atau beberapa bulan tunggakan, lalu lakukan pembayaran langsung di halaman ini.</p></div>
                {selectedStudent && <span className="cashier-open-count">{invoicesForStudent.length} bulan belum lunas</span>}
              </div>
              {!selectedStudent ? (
                <div className="cashier-invoice-empty">Cari dan pilih siswa terlebih dahulu untuk melihat bulan tunggakan.</div>
              ) : (
                <div className="cashier-rapel-pay-grid">
                  <div className="cashier-rapel-months-pane">
                    <div className="cashier-invoice-actions">
                      <span>Pilih bulan tunggakan yang akan dibayar</span>
                      {invoicesForStudent.length > 0 && (
                        <button type="button" onClick={toggleAllInvoices}>
                          {selectedInvoiceIds.length === invoicesForStudent.length ? 'Batal pilih semua' : `Pilih semua (${invoicesForStudent.length})`}
                        </button>
                      )}
                    </div>
                    {invoicesForStudent.length > 0 ? (
                      <div className="cashier-rapel-pay-list">
                        {invoicesForStudent.map((invoice) => {
                          const paid = getInvoicePaidAmount(invoice);
                          const invBalance = getInvoiceBalance(invoice);
                          const checked = selectedInvoiceIds.includes(invoice.id);
                          const isPartial = paid > 0 && invBalance > 0;
                          return (
                            <label key={invoice.id} className={`cashier-rapel-pay-item${checked ? ' is-selected' : ''}`}>
                              <input type="checkbox" checked={checked} onChange={() => toggleInvoiceSelection(invoice.id)} />
                              <div className="cashier-rapel-pay-item-info">
                                <strong>{formatPeriod(invoice.month, invoice.year)}</strong>
                                <small>Nominal {formatRupiah(invoice.amount)} · T.A. {invoice.schoolYear}</small>
                              </div>
                              <div className="cashier-rapel-pay-item-bal">
                                <strong>{formatRupiah(invBalance)}</strong>
                                <span className={`cashier-invoice-status${isPartial ? ' is-partial' : ''}`}>{isPartial ? 'Sebagian' : 'Belum Dibayar'}</span>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="cashier-invoice-empty">Tidak ada tagihan belum lunas untuk siswa ini.</div>
                    )}
                  </div>
                  <div className="cashier-rapel-form-pane">
                    <div className="cashier-payment-card-heading">
                      <div className="cashier-payment-icon"><ReceiptText size={18} /></div>
                      <div><h2>Form Pembayaran Rapel</h2><p>Alokasi otomatis berurutan menurut bulan.</p></div>
                    </div>
                    {renderPaymentForm({ isRapelMode: true })}
                  </div>
                </div>
              )}
            </section>
          )}

          {transactionMode === 'payment' && (
            <section className="cashier-invoices-card">
              <div className="cashier-section-heading">
                <div><h2>Tagihan belum lunas</h2><p>{selectedStudent ? `Tagihan untuk ${selectedStudent.name}` : 'Pilih siswa untuk menampilkan tagihan.'}</p></div>
                {selectedStudent && <span className="cashier-open-count">{invoicesForStudent.length} bulan belum lunas</span>}
              </div>
              {selectedStudent && invoicesForStudent.length ? <>
                <div className="cashier-invoice-actions"><span>Pilih periode yang akan dibayar</span><button type="button" onClick={toggleAllInvoices}>{selectedInvoiceIds.length === invoicesForStudent.length ? 'Batal pilih semua' : `Pilih semua (${invoicesForStudent.length})`}</button></div>
                <div className="cashier-invoice-table-scroll"><table className="cashier-invoice-table">
                  <thead><tr><th><span className="sr-only">Pilih</span></th><th>Periode tagihan</th><th>Nominal SPP</th><th>Status</th><th>Sudah dibayar</th><th>Sisa</th></tr></thead>
                  <tbody>{invoicesForStudent.map((invoice) => {
                    const paid = getInvoicePaidAmount(invoice);
                    const balanceAmount = getInvoiceBalance(invoice);
                    const isPartial = paid > 0 && balanceAmount > 0;
                    return <tr className={selectedInvoiceIds.includes(invoice.id) ? 'is-selected' : ''} key={invoice.id}>
                      <td><input aria-label={`Pilih tagihan ${formatPeriod(invoice.month, invoice.year)}`} type="checkbox" checked={selectedInvoiceIds.includes(invoice.id)} onChange={() => toggleInvoiceSelection(invoice.id)} /></td>
                      <td><strong>{formatPeriod(invoice.month, invoice.year)}</strong><small>T.A. {invoice.schoolYear}</small></td>
                      <td>{formatRupiah(invoice.amount)}</td>
                      <td><span className={`cashier-invoice-status${isPartial ? ' is-partial' : ''}`}>{isPartial ? 'Dibayar Sebagian' : 'Belum Dibayar'}</span></td>
                      <td>{formatRupiah(paid)}</td><td className="cashier-invoice-balance-value">{formatRupiah(balanceAmount)}</td>
                    </tr>;
                  })}</tbody>
                </table></div>
              </> : <div className="cashier-invoice-empty">{selectedStudent ? 'Tidak ada tagihan yang perlu dibayar.' : 'Belum ada siswa dipilih.'}</div>}
              {selectedStudent && invoicesForStudent.length > 0 && <div className="cashier-arrears-total">
                <div><span>Jumlah bulan menunggak</span><strong>{invoicesForStudent.length} bulan</strong></div>
                <div><span>Total nominal tagihan</span><strong>{formatRupiah(openInvoiceTotal)}</strong></div>
                <div><span>Pembayaran dialokasikan</span><strong>{formatRupiah(allocatedToOpenInvoices)}</strong></div>
                <div><span>Total sisa tunggakan</span><strong>{formatRupiah(outstandingTotal)}</strong></div>
              </div>}
            </section>
          )}

          {transactionMode === 'rapel' && (
            <section className="cashier-rapel-card" aria-labelledby="rapel-title">
              <div className="cashier-section-heading">
                <div><h2 id="rapel-title">Tambahkan tagihan rapel baru (opsional)</h2><p>Gunakan bila siswa belum memiliki tagihan pada bulan tertentu. Ini hanya membuat tagihan, belum mencatat pembayaran.</p></div>
              </div>
              {!selectedStudent ? <div className="cashier-invoice-empty">Cari dan pilih satu siswa terlebih dahulu.</div> : <div className="cashier-rapel-form">
                <label className="cashier-field cashier-rapel-year"><span>Tahun kalender tagihan</span><input aria-label="Tahun tagihan rapel" type="number" inputMode="numeric" min="2000" max="2100" step="1" value={rapelYear} onChange={(event) => setRapelYear(event.target.value)} /></label>
                <fieldset className="cashier-rapel-month-fieldset"><legend>Pilih bulan yang akan dibuat tagihannya</legend><div className="cashier-rapel-month-grid">
                  {MONTH_OPTIONS.map((opt) => <label key={opt.value} className={rapelMonths.includes(opt.value) ? 'is-selected' : ''}>
                    <input type="checkbox" checked={rapelMonths.includes(opt.value)} onChange={() => setRapelMonths((current) => current.includes(opt.value) ? current.filter((item) => item !== opt.value) : [...current, opt.value])} />
                    <span>{opt.label} {rapelYear || currentPeriod.year}</span>
                  </label>)}
                </div></fieldset>
                {rapelRows.length > 0 && <div className="cashier-rapel-review" aria-live="polite">
                  <strong>Rincian tagihan baru</strong>
                  {rapelRows.map(({ month, year, invoice, tariff }) => <div className="cashier-rapel-review-row" key={`${year}-${month}`}>
                    <span>{formatPeriod(month, year)} (T.A. {getSchoolYearForPeriod(month, year)})</span>
                    {invoice ? <small className="is-warning">Sudah ada tagihan · dilewati</small> : tariff ? <strong>{formatRupiah(tariff.amount)}</strong> : <small className="is-warning">Tarif belum tersedia</small>}
                  </div>)}
                  <div className="cashier-rapel-review-total"><span>Total tagihan baru</span><strong>{formatRupiah(rapelTotal)}</strong></div>
                  <small className="cashier-rapel-unpaid-note">Tagihan baru berstatus Belum Lunas (Rp0 dibayar). Setelah tersimpan, langsung dapat dibayar melalui bagian Pembayaran Rapel SPP Langsung di atas.</small>
                </div>}
                <div className="cashier-rapel-actions"><button type="button" className="button button-secondary" onClick={() => setRapelMonths([])}>Bersihkan Pilihan</button><button type="button" className="button button-primary" disabled={rapelSaving || !selectedStudent || rapelAvailableRows.length === 0} onClick={saveRapelInvoices}>{rapelSaving ? 'Menyimpan…' : 'Simpan Tagihan Rapel'}</button></div>
              </div>}
            </section>
          )}

          <section className="cashier-recent-card">
            <div className="cashier-section-heading">
              <div><h2>Transaksi terbaru</h2><p>Transaksi terakhir yang tersimpan di database.</p></div>
              <span className="cashier-recent-total">{data.transactions.length} total</span>
            </div>
            {latestTransactions.length ? <div className="cashier-recent-list">
              {latestTransactions.map((transaction) => {
                const student = studentById[transaction.studentId];
                const invoice = data.invoices.find((item) => item.id === transaction.invoiceId);
                return <article className="cashier-recent-row" key={transaction.id}>
                  <div className="cashier-recent-icon"><ReceiptText size={16} /></div>
                  <div className="cashier-recent-copy"><strong>{student?.name || 'Data siswa tidak tersedia'}</strong><span>{formatDate(transaction.date)} · {invoice ? formatPeriod(invoice.month, invoice.year) : 'Tagihan tidak tersedia'}</span></div>
                  <strong className="cashier-recent-amount">{formatRupiah(transaction.amount)}</strong>
                  <button className="cashier-receipt-link" type="button" onClick={() => showTransactionReceipt(transaction)} aria-label={`Lihat bukti untuk ${displayTransactionNumber(transaction)}`}><ArrowRight size={16} /></button>
                </article>;
              })}
            </div> : <div className="cashier-invoice-empty">Belum ada transaksi.</div>}
          </section>
        </div>

        {transactionMode === 'payment' && <aside className="cashier-side-column">
          <section className="cashier-payment-card">
            <div className="cashier-payment-card-heading"><div className="cashier-payment-icon"><ReceiptText size={18} /></div><div><h2>Rincian pembayaran</h2><p>Periksa nominal sebelum menyimpan.</p></div></div>
            {renderPaymentForm({ isRapelMode: false })}
          </section>
          <div className="cashier-guidance"><Info size={16} /><span>Pembayaran dapat dialokasikan ke satu atau beberapa bulan yang dipilih. Riwayat dan sisa setiap tagihan diperbarui setelah transaksi dikonfirmasi.</span></div>
        </aside>}
      </div>

      {confirmGenerate && (
        <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !generatingInvoices && setConfirmGenerate(false)}>
          <section className="entity-dialog" role="dialog" aria-modal="true" aria-labelledby="generate-confirm-title">
            <header className="entity-dialog-header"><h3 id="generate-confirm-title">Konfirmasi Pembuatan Tagihan</h3><button type="button" className="icon-button" disabled={generatingInvoices} onClick={() => setConfirmGenerate(false)} aria-label="Tutup konfirmasi">×</button></header>
            <div className="confirmation-content">
              <p>Sistem akan memeriksa seluruh siswa aktif dan membuat tagihan hanya bagi siswa yang belum memiliki tagihan pada periode ini. Tagihan lama tidak diubah.</p>
              <dl className="detail-list">
                <div className="detail-item"><dt>Periode kalender</dt><dd>{selectedPeriodLabel}</dd></div>
                <div className="detail-item"><dt>Tahun ajaran tarif</dt><dd>{selectedSchoolYear}</dd></div>
                <div className="detail-item"><dt>Siswa aktif terdaftar</dt><dd>{activeStudentsCount} siswa</dd></div>
                <div className="detail-item"><dt>Proteksi duplikasi</dt><dd>Aktif (dilewati otomatis)</dd></div>
              </dl>
              <div className="dialog-actions">
                <button type="button" className="button button-secondary" disabled={generatingInvoices} onClick={() => setConfirmGenerate(false)}>Batal</button>
                <button type="button" className="button button-primary" disabled={generatingInvoices} onClick={handleConfirmGenerateInvoices}>{generatingInvoices ? 'Membuat…' : 'Ya, Buat Tagihan'}</button>
              </div>
            </div>
          </section>
        </div>
      )}

      {confirmation && selectedInvoices.length > 0 && <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !paymentSaving && setConfirmation(false)}>
        <section className="entity-dialog" role="dialog" aria-modal="true" aria-labelledby="payment-confirm-title">
          <header className="entity-dialog-header"><h3 id="payment-confirm-title">Konfirmasi Pembayaran</h3><button type="button" className="icon-button" disabled={paymentSaving} onClick={() => setConfirmation(false)} aria-label="Tutup konfirmasi">×</button></header>
          <div className="confirmation-content"><p>Periksa kembali transaksi berikut sebelum disimpan.</p><dl className="detail-list">
            <div className="detail-item"><dt>Siswa</dt><dd>{selectedStudent?.name} (NIS {selectedStudent?.nis})</dd></div>
            <div className="detail-item"><dt>Bulan dipilih</dt><dd>{selectedInvoices.map((item) => formatPeriod(item.month, item.year)).join(', ')}</dd></div>
            <div className="detail-item"><dt>Tanggal</dt><dd>{formatDate(date)}</dd></div>
            <div className="detail-item"><dt>Jumlah bayar</dt><dd>{formatRupiah(numericAmount)}</dd></div>
            <div className="detail-item"><dt>Sisa setelah bayar</dt><dd>{formatRupiah(Math.max(0, outstandingTotal - numericAmount))}</dd></div>
            <div className="detail-item"><dt>Metode pembayaran</dt><dd>{method}</dd></div>
            {method === 'Tunai' && cashReceived !== '' && <><div className="detail-item"><dt>Uang diterima</dt><dd>{formatRupiah(Number(cashReceived))}</dd></div><div className="detail-item"><dt>Kembalian</dt><dd>{formatRupiah(Math.max(0, Number(cashReceived) - numericAmount))}</dd></div></>}
          </dl>
          {allocationPreview.length > 0 && (
            <div className="cashier-allocation-preview">
              <strong>Rincian alokasi per bulan</strong>
              {allocationPreview.map((row) => (
                <div key={row.invoiceId} className="cashier-allocation-row">
                  <span>{row.period}</span>
                  <strong>{formatRupiah(row.allocated)}</strong>
                  <small>{row.balanceAfter === 0 ? 'Lunas' : `Sisa ${formatRupiah(row.balanceAfter)}`}</small>
                </div>
              ))}
            </div>
          )}
          <div className="dialog-actions"><button type="button" className="button button-secondary" disabled={paymentSaving} onClick={() => setConfirmation(false)}>Kembali</button><button type="button" className="button button-primary" disabled={paymentSaving} onClick={confirmPayment}>{paymentSaving ? 'Menyimpan…' : 'Konfirmasi & Simpan'}</button></div></div>
        </section>
      </div>}
      {receipt && <PaymentReceipt transaction={receipt.transaction} invoice={receipt.invoice} student={receipt.student} className={receipt.className} onClose={() => setReceipt(null)} />}
    </div>
  );
}
