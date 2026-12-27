import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCheck, Clock3, FileText, MessageCircle, MessageSquare, Pencil, RefreshCw, Search, Send, ShieldCheck, Smartphone, X } from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import Feedback from '../components/ui/Feedback';
import EntityDialog from '../components/ui/EntityDialog';
import PaymentReceipt from '../components/ui/PaymentReceipt';
import { useToast } from '../components/ui/ToastProvider';
import { useData } from '../app/DataProvider';
import { apiRequest } from '../services/api';
import { formatDate, formatPeriod, formatRupiah, getInvoiceBalance } from '../utils/formatters';
import { displayTransactionNumber } from '../utils/transactionNumber';
import { displayWhatsAppStatus, getProductionWhatsAppMessages } from '../utils/whatsappStatus';

function formatLongIndonesianDate(value) {
  if (!value) return '-';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function buildPaymentConfirmationMessage({ student, invoice, transaction }) {
  return [
    "Assalamu'alaikum warahmatullahi wabarakatuh.",
    '',
    'Yth. Bapak/Ibu Wali Murid,',
    '',
    'Kami informasikan bahwa pembayaran SPP telah berhasil dicatat.',
    '',
    `Nama Siswa: ${student.name}`,
    `NIS: ${student.nis || '-'}`,
    `Periode Pembayaran: ${formatPeriod(invoice.month, invoice.year)}`,
    `Nominal Pembayaran: ${formatRupiah(Number(transaction.amount))}`,
    `Sisa Tagihan: ${formatRupiah(getInvoiceBalance(invoice))}`,
    `Tanggal Pembayaran: ${formatLongIndonesianDate(transaction.date)}`,
    '',
    'Terima kasih atas pembayaran yang telah dilakukan.',
    '',
    "Wassalamu'alaikum warahmatullahi wabarakatuh.",
    '',
    'MA Darul Ihya',
  ].join('\n');
}

function normalizePreviewWhatsapp(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed || !/^[\d+\s()-]+$/.test(trimmed)) return '';
  let normalized = trimmed.replace(/[\s()-]/g, '');
  if (normalized.startsWith('+')) normalized = normalized.slice(1);
  if (/^08\d+$/.test(normalized)) normalized = `62${normalized.slice(1)}`;
  return /^[1-9]\d{7,18}$/.test(normalized) ? normalized : '';
}

function cleanTemplateForRealSend(text) {
  return String(text || '')
    .replace(/\s*pesan ini adalah simulasi\.?/gi, '')
    .replace(/\bpengingat simulasi\b/gi, 'pengingat')
    .replace(/\bsimulasi\b/gi, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.!?])/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export default function WhatsApp() {
  const { data, saveTemplate, sendWhatsApp, refreshWhatsAppMessages } = useData();
  const toast = useToast();
  const [studentId, setStudentId] = useState(data.students[0]?.id || '');
  const [templateId, setTemplateId] = useState(data.waTemplates[0]?.id || '');
  const [invoiceId, setInvoiceId] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [receiptPreview, setReceiptPreview] = useState(null);
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [templateError, setTemplateError] = useState('');
  const [templateFieldErrors, setTemplateFieldErrors] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [feedbackTone, setFeedbackTone] = useState('success');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [expandedMessage, setExpandedMessage] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [provider, setProvider] = useState({
    status: 'checking',
    connected: false,
    errorCode: null,
    message: 'Memeriksa koneksi gateway…',
  });
  const [isChecking, setIsChecking] = useState(false);
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);
  const hasCheckedRef = useRef(false);

  useEffect(() => {
    if (!studentId && data.students.length) {
      setStudentId(data.students[0].id);
    } else if (studentId && data.students.length && !data.students.some((item) => item.id === studentId)) {
      setStudentId(data.students[0].id);
    }
  }, [data.students, studentId]);

  useEffect(() => {
    if (!templateId && data.waTemplates.length) {
      setTemplateId(data.waTemplates[0].id);
    } else if (templateId && data.waTemplates.length && !data.waTemplates.some((item) => item.id === templateId)) {
      setTemplateId(data.waTemplates[0].id);
    }
  }, [data.waTemplates, templateId]);

  const checkProvider = useCallback(async ({ manual = false } = {}) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (mountedRef.current) {
      setIsChecking(true);
      if (manual || !hasCheckedRef.current) {
        setProvider((current) => ({ ...current, status: 'checking', message: 'Memeriksa koneksi gateway…' }));
      }
    }
    try {
      const result = await apiRequest('/wa-provider/status');
      if (!mountedRef.current) return;
      const status = result?.status || (result?.connected === true ? 'connected' : 'failed');
      const connected = status === 'connected' && result?.connected === true;
      const authRejected = result?.errorCode === 'invalid_token';
      setProvider({
        status,
        connected,
        errorCode: result?.errorCode || null,
        message: authRejected
          ? 'Token gateway ditolak. Periksa konfigurasi token pada server.'
          : connected
          ? 'Gateway WhatsApp terhubung.'
          : status === 'disconnected'
            ? 'Gateway WhatsApp terputus.'
            : status === 'not_configured'
              ? 'Gateway WhatsApp belum dikonfigurasi.'
              : 'Status gateway WhatsApp belum dapat dipastikan.',
      });
    } catch (cause) {
      if (!mountedRef.current) return;
      const notConfigured = /belum dikonfigurasi/i.test(cause.message);
      setProvider({
        status: notConfigured ? 'not_configured' : 'failed',
        connected: false,
        errorCode: notConfigured ? 'not_configured' : 'network_error',
        message: notConfigured ? 'Gateway WhatsApp belum dikonfigurasi.' : 'Status gateway WhatsApp belum dapat dipastikan.',
      });
    } finally {
      hasCheckedRef.current = true;
      inFlightRef.current = false;
      if (mountedRef.current) setIsChecking(false);
    }
  }, []);
  useEffect(() => {
    mountedRef.current = true;
    checkProvider();
    const interval = window.setInterval(() => {
      checkProvider();
    }, 30000);
    return () => {
      mountedRef.current = false;
      window.clearInterval(interval);
    };
  }, [checkProvider]);

  useEffect(() => {
    refreshWhatsAppMessages().catch(() => {});
    const interval = window.setInterval(() => refreshWhatsAppMessages().catch(() => {}), 15000);
    return () => window.clearInterval(interval);
  }, [refreshWhatsAppMessages]);

  const statusLabel = provider.status === 'checking'
    ? 'Memeriksa Koneksi'
    : provider.status === 'connected'
      ? 'Terhubung'
      : provider.status === 'disconnected'
        ? 'Perangkat Terputus'
        : provider.status === 'connecting'
          ? 'Menghubungkan'
          : provider.status === 'not_configured'
            ? 'Belum Dikonfigurasi'
            : 'Gagal Terhubung';
  const studentById = useMemo(() => Object.fromEntries(data.students.map((student) => [student.id, student])), [data.students]);
  const selectedStudent = studentById[studentId];
  const selectedClass = data.classes.find((item) => item.id === selectedStudent?.classId);
  const template = data.waTemplates.find((item) => item.id === templateId);
  const studentInvoices = useMemo(
    () => data.invoices
      .filter((invoice) => invoice.studentId === studentId)
      .sort((a, b) => b.year - a.year || b.month - a.month),
    [data.invoices, studentId],
  );
  const isReminderTemplate = Boolean(template && /pengingat/i.test(template.name));
  const isConfirmationTemplate = Boolean(template && /konfirmasi/i.test(template.name));

  useEffect(() => {
    if (!studentInvoices.length) {
      if (invoiceId) setInvoiceId('');
      return;
    }
    const stillValid = studentInvoices.some((inv) => inv.id === invoiceId);
    if (!stillValid) {
      const preferred = isReminderTemplate
        ? (studentInvoices.find((inv) => getInvoiceBalance(inv) > 0) || studentInvoices[0])
        : (studentInvoices.find((inv) => data.transactions.some((tr) => tr.invoiceId === inv.id && tr.status === 'Berhasil')) || studentInvoices[0]);
      setInvoiceId(preferred.id);
    }
  }, [studentInvoices, invoiceId, isReminderTemplate, data.transactions]);

  const selectedInvoice = studentInvoices.find((inv) => inv.id === invoiceId) || null;
  const invoiceTransactions = useMemo(
    () => (selectedInvoice
      ? data.transactions
        .filter((tr) => tr.studentId === studentId && tr.invoiceId === selectedInvoice.id && tr.status === 'Berhasil')
        .sort((a, b) => String(b.date).localeCompare(String(a.date)))
      : []),
    [data.transactions, studentId, selectedInvoice],
  );

  useEffect(() => {
    if (!invoiceTransactions.length) {
      if (transactionId) setTransactionId('');
      return;
    }
    if (!invoiceTransactions.some((tr) => tr.id === transactionId)) {
      setTransactionId(invoiceTransactions[0].id);
    }
  }, [invoiceTransactions, transactionId]);

  const selectedTransaction = isConfirmationTemplate
    ? (invoiceTransactions.find((tr) => tr.id === transactionId) || null)
    : null;
  const selectedBalance = selectedInvoice ? getInvoiceBalance(selectedInvoice) : null;
  const normalizedTarget = normalizePreviewWhatsapp(selectedStudent?.parentWhatsapp);

  const preview = useMemo(() => {
    if (!selectedStudent || !template || !selectedInvoice) return '';
    if (isConfirmationTemplate && selectedTransaction) {
      return buildPaymentConfirmationMessage({
        student: selectedStudent,
        invoice: selectedInvoice,
        transaction: selectedTransaction,
      });
    }
    const values = {
      nama: selectedStudent.name,
      nama_siswa: selectedStudent.name,
      nis: selectedStudent.nis || '-',
      periode: formatPeriod(selectedInvoice.month, selectedInvoice.year),
      nominal: formatRupiah(Number(selectedInvoice.amount)),
      sisa: formatRupiah(getInvoiceBalance(selectedInvoice)),
      sisa_tagihan: formatRupiah(getInvoiceBalance(selectedInvoice)),
      tanggal: selectedTransaction ? formatLongIndonesianDate(selectedTransaction.date) : '-',
    };
    const rendered = template.body.replace(/\{(nama|nama_siswa|nis|periode|nominal|sisa|sisa_tagihan|tanggal)\}/g, (_, key) => values[key]);
    return cleanTemplateForRealSend(rendered);
  }, [selectedStudent, template, selectedInvoice, isConfirmationTemplate, selectedTransaction]);

  const disabledReason = !provider.connected
    ? 'Perangkat WhatsApp belum terhubung.'
    : !selectedStudent
      ? 'Belum ada data siswa dari database.'
      : selectedStudent.status !== 'Aktif'
        ? 'Pesan hanya dapat dikirim ke siswa berstatus Aktif.'
        : !normalizedTarget
          ? 'Nomor WhatsApp wali belum valid.'
          : !template
            ? 'Belum ada template WhatsApp dari database.'
            : template.status === 'Nonaktif'
              ? 'Template yang dipilih berstatus Nonaktif.'
              : !selectedInvoice
                ? 'Belum ada tagihan di database untuk siswa ini.'
                : isReminderTemplate && selectedBalance === 0
                  ? 'Tagihan ini sudah lunas (sisa Rp0). Pilih tagihan yang belum lunas atau gunakan template Konfirmasi pembayaran.'
                  : !preview
                    ? 'Isi pesan belum tersedia.'
                    : '';

  const canSend = Boolean(!disabledReason && !sending);
  const productionMessages = getProductionWhatsAppMessages(data.waMessages);
  const succeeded = productionMessages.filter((message) => displayWhatsAppStatus(message) === 'Terkirim').length;
  const filteredMessages = productionMessages.filter((message) => {
    const student = studentById[message.studentId];
    const matchesQuery = `${student?.name || ''} ${student?.nis || ''} ${message.recipient} ${message.templateName} ${message.body}`.toLowerCase().includes(query.toLowerCase());
    return matchesQuery && (!typeFilter || message.templateId === typeFilter) && (!statusFilter || displayWhatsAppStatus(message) === statusFilter);
  });

  const handleConfirmSend = async () => {
    if (!canSend || sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    setConfirmOpen(false);
    try {
      const result = await sendWhatsApp({
        studentId,
        templateId,
        invoiceId: selectedInvoice.id,
        ...(selectedTransaction ? { transactionId: selectedTransaction.id } : {}),
      });
      const msg = 'Pesan WhatsApp berhasil dikirim.';
      setFeedbackTone('success');
      setFeedback(msg);
      toast.success(msg);
    } catch (cause) {
      setFeedbackTone('error');
      const msg = cause.status === 502
        ? /token perangkat fonnte tidak valid|token gateway ditolak/i.test(cause.message)
          ? 'Token gateway ditolak. Periksa konfigurasi token pada server.'
          : 'Pesan WhatsApp gagal dikirim. Periksa nomor tujuan dan koneksi.'
        : cause.status === 503 || !cause.status
          ? 'Pengiriman belum dapat dikonfirmasi. Periksa riwayat pesan sebelum mencoba lagi.'
          : cause.message;
      setFeedback(msg);
      if (cause.status === 503 || !cause.status) toast.warning(msg);
      else toast.error(msg);
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  const handleTemplateSave = async (formValues) => {
    setTemplateError('');
    setTemplateFieldErrors(null);
    try {
      await saveTemplate({ ...editingTemplate, name: formValues.name.trim(), body: formValues.body.trim() });
      const msg = 'Template WhatsApp berhasil diperbarui.';
      setEditingTemplate(null);
      setFeedbackTone('success');
      setFeedback(msg);
      toast.success(msg);
    } catch (cause) {
      setTemplateFieldErrors(cause.fieldErrors || null);
      setTemplateError(cause.message);
      setFeedbackTone('error');
      setFeedback(cause.message);
      toast.error(cause.message);
    }
  };

  return (
    <div className="whatsapp-page">
      <PageHeader title="WhatsApp Gateway" description="Kelola template, periksa koneksi, dan tinjau riwayat pesan." />
      <Feedback message={feedback} tone={feedbackTone} />

      <section className="wa-gateway-banner" aria-label="Status koneksi WhatsApp">
        <div className="wa-gateway-brand"><span className="wa-brand-icon"><MessageCircle size={21} /></span><div><strong>MA Darul Ihya</strong><span>WhatsApp Gateway</span></div></div>
        <div className="wa-banner-actions">
          <div className={`wa-connection-state is-${provider.status}`}><span className="wa-live-dot" /> {statusLabel}</div>
          <button type="button" className="wa-refresh-button" disabled={isChecking} onClick={() => checkProvider({ manual: true })}><RefreshCw size={14} className={isChecking ? 'wa-spin' : ''} />{isChecking ? 'Memeriksa…' : 'Periksa Koneksi Sekarang'}</button>
        </div>
      </section>

      <section className="wa-summary-grid" aria-label="Ringkasan gateway">
        <article className="metric-card"><div className="wa-stat-icon"><ShieldCheck size={18} /></div><span className="metric-label">Status gateway</span><strong className="metric-value">{statusLabel}</strong><span className="metric-note">{provider.errorCode === 'invalid_token' ? 'Token gateway ditolak. Periksa konfigurasi token pada server.' : provider.connected ? 'Siap mengirim pesan' : provider.message}</span></article>
        <article className="metric-card"><div className="wa-stat-icon"><MessageSquare size={18} /></div><span className="metric-label">Template pesan</span><strong className="metric-value">{data.waTemplates.length}</strong><span className="metric-note">Template dari database</span></article>
        <article className="metric-card"><div className="wa-stat-icon"><CheckCheck size={18} /></div><span className="metric-label">Terkirim</span><strong className="metric-value">{succeeded}</strong><span className="metric-note">Permintaan berhasil diterima</span></article>
        <article className="metric-card"><div className="wa-stat-icon"><Clock3 size={18} /></div><span className="metric-label">Total log pesan</span><strong className="metric-value">{productionMessages.length}</strong><span className="metric-note">Riwayat pengiriman produksi</span></article>
      </section>

      <div className="wa-redesign-grid">
        <section className="content-card wa-compose-card">
          <div className="wa-section-heading"><div className="wa-section-icon"><Send size={17} /></div><div><h3>Notifikasi WhatsApp</h3><p>Pilih penerima, jenis notifikasi, dan tagihan sebelum mengirim.</p></div></div>
          <div className="wa-compose-form">
            <div className="field"><label htmlFor="wa-student">Pilih siswa</label><select id="wa-student" value={studentId} onChange={(event) => { setStudentId(event.target.value); setInvoiceId(''); setFeedback(''); }}>
              {!data.students.length && <option value="">Belum ada data siswa</option>}
              {data.students.map((student) => <option key={student.id} value={student.id}>{student.name} · {student.nis}{student.status !== 'Aktif' ? ` (${student.status})` : ''}</option>)}
            </select></div>
            <div className="field"><label htmlFor="wa-template">Jenis notifikasi / template</label><select id="wa-template" value={templateId} onChange={(event) => { setTemplateId(event.target.value); setFeedback(''); }}>
              {!data.waTemplates.length && <option value="">Belum ada template</option>}
              {data.waTemplates.map((item) => <option key={item.id} value={item.id}>{item.name}{item.status === 'Nonaktif' ? ' (Nonaktif)' : ''}</option>)}
            </select></div>
            <div className="field"><label htmlFor="wa-invoice">Tagihan SPP</label><select id="wa-invoice" value={invoiceId} onChange={(event) => { setInvoiceId(event.target.value); setTransactionId(''); setFeedback(''); }} disabled={!studentInvoices.length}>
              {!studentInvoices.length && <option value="">Belum ada tagihan di database untuk siswa ini</option>}
              {studentInvoices.map((inv) => {
                const balance = getInvoiceBalance(inv);
                return <option key={inv.id} value={inv.id}>{formatPeriod(inv.month, inv.year)} · Nominal {formatRupiah(inv.amount)} · Sisa {formatRupiah(balance)} ({balance === 0 ? 'Lunas' : 'Belum Lunas'})</option>;
              })}
            </select></div>
            {isConfirmationTemplate && (
              <div className="field">
                <label htmlFor="wa-transaction">Bukti transaksi pembayaran (database)</label>
                <select id="wa-transaction" value={transactionId} onChange={(event) => { setTransactionId(event.target.value); setFeedback(''); }} disabled={!invoiceTransactions.length}>
                  {!invoiceTransactions.length && <option value="">Belum ada transaksi berhasil pada tagihan ini</option>}
                  {invoiceTransactions.map((tr) => (
                    <option key={tr.id} value={tr.id}>{displayTransactionNumber(tr)} · {formatDate(tr.date)} · {formatRupiah(tr.amount)} · {tr.method || 'Tunai'}</option>
                  ))}
                </select>
                {selectedTransaction && <button type="button" className="button button-secondary wa-proof-preview-btn" onClick={() => setReceiptPreview({ transaction: selectedTransaction, invoice: selectedInvoice, student: selectedStudent, className: selectedClass?.name })}><FileText size={15} /> Pratinjau Bukti Pembayaran</button>}
              </div>
            )}
            <div className="wa-recipient"><span><Smartphone size={15} /> Nomor WhatsApp wali</span><strong>{normalizedTarget || selectedStudent?.parentWhatsapp || 'Data belum tersedia'}</strong></div>
            <div className="wa-chat-preview" aria-label="Pratinjau pesan WhatsApp">
              <div className="wa-chat-top"><span className="wa-chat-avatar">DI</span><div><strong>MA Darul Ihya</strong><span>Pratinjau pesan akhir</span></div><span className="wa-chat-status">PRATINJAU</span></div>
              <div className="wa-chat-body"><span className="wa-today">DATA DARI DATABASE</span><div className="wa-chat-bubble"><p>{preview || 'Data siswa, template, atau tagihan belum tersedia untuk menyusun pesan.'}</p><div className="wa-chat-time">Pratinjau <CheckCheck size={14} /></div></div><div className="wa-chat-disclaimer">Pesan hanya dikirim setelah operator menyetujui dialog konfirmasi.</div></div>
            </div>
            <button className="button button-primary wa-send-button" type="button" disabled={!canSend} onClick={() => setConfirmOpen(true)}><Send size={16} />{sending ? 'Mengirim…' : 'Kirim Pesan'}</button>
            {disabledReason && provider.status !== 'not_configured' && provider.status !== 'disconnected' && provider.status !== 'failed' && <p className="wa-hint">{disabledReason}</p>}
            {provider.status === 'not_configured' && <p className="wa-hint">Gateway WhatsApp belum dikonfigurasi pada server.</p>}
            {provider.status === 'disconnected' && <p className="wa-hint">Gateway WhatsApp terputus. Periksa koneksi perangkat pada pengaturan server.</p>}
            {provider.status === 'failed' && <p className="wa-hint">Koneksi gateway WhatsApp belum dapat diperiksa. Coba lagi nanti.</p>}
          </div>
        </section>

        <section className="content-card wa-templates-card">
          <div className="wa-section-heading"><div className="wa-section-icon"><MessageSquare size={17} /></div><div><h3>Template notifikasi</h3><p>Template tersimpan di database aplikasi.</p></div></div>
          <div className="wa-template-list">{data.waTemplates.map((item) => <article className="wa-template" key={item.id}>
            <div className="wa-template-copy"><strong>{item.name}</strong><span><span className="wa-template-dot" />{item.status}</span><p>{cleanTemplateForRealSend(item.body)}</p></div><button className="icon-button" aria-label={`Edit ${item.name}`} onClick={() => { setFeedback(''); setTemplateError(''); setTemplateFieldErrors(null); setEditingTemplate({ ...item, body: cleanTemplateForRealSend(item.body) }); }}><Pencil size={16} /></button>
          </article>)}{!data.waTemplates.length && <p className="table-empty">Belum ada template.</p>}</div>
          <p className="wa-hint">Variabel: <code>{'{nama}'}</code>, <code>{'{periode}'}</code>, <code>{'{nominal}'}</code>, <code>{'{sisa}'}</code>.</p>
          <div className="wa-template-notice"><ShieldCheck size={16} /><span>Pesan tidak dikirim sampai petugas mengonfirmasi pengiriman.</span></div>
        </section>
      </div>

      <section className="table-card wa-log-card">
        <div className="wa-log-heading"><div><h3>Riwayat pesan</h3><p>Status pengiriman WhatsApp.</p></div><span className="status-badge neutral">{filteredMessages.length} catatan</span></div>
        <div className="wa-log-toolbar">
          <label className="wa-search"><Search size={17} /><span className="sr-only">Cari log</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nama, NIS, nomor, atau pesan..." /></label>
          <label className="sr-only" htmlFor="wa-type-filter">Filter jenis notifikasi</label><select id="wa-type-filter" className="filter-control" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}><option value="">Semua jenis notifikasi</option>{data.waTemplates.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
          <label className="sr-only" htmlFor="wa-status-filter">Filter status pengiriman</label><select id="wa-status-filter" className="filter-control" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">Semua status</option>{[...new Set(productionMessages.map(displayWhatsAppStatus))].map((status) => <option key={status}>{status}</option>)}</select>
        </div>
        <div className="table-scroll"><table className="data-table wa-log-table"><thead><tr><th>Waktu</th><th>Siswa &amp; kelas</th><th>Nomor tujuan</th><th>Jenis notifikasi</th><th>Ringkasan pesan</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>{filteredMessages.map((message) => { const student = studentById[message.studentId]; const klass = data.classes.find((item) => item.id === student?.classId); return <React.Fragment key={message.id}><tr>
            <td><strong>{formatDate(message.statusUpdatedAt || message.createdAt)}</strong><span className="cell-secondary">{new Date(message.statusUpdatedAt || message.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} · ID {message.id.slice(-7)}</span></td>
            <td><strong>{student?.name || 'Data siswa tidak tersedia'}</strong><span className="cell-secondary">{klass?.name || 'Kelas tidak tersedia'}{student?.nis ? ` · NIS ${student.nis}` : ''}</span></td>
            <td>{message.recipient || '-'}</td><td>{message.templateName || '-'}</td><td><span className="wa-log-body">{message.body}</span></td>
            <td><span className={`status-badge${displayWhatsAppStatus(message) === 'Gagal' ? ' is-error' : displayWhatsAppStatus(message) === 'Belum dipastikan' ? ' neutral' : ''}`}>{displayWhatsAppStatus(message)}</span></td>
            <td><button className="table-action" aria-expanded={expandedMessage === message.id} onClick={() => setExpandedMessage(expandedMessage === message.id ? '' : message.id)}>{expandedMessage === message.id ? 'Tutup' : 'Lihat pesan'}</button></td>
          </tr>{expandedMessage === message.id && <tr className="wa-expanded-row"><td colSpan="7"><strong>Isi pesan</strong><p>{message.body}</p><span>Dicatat pada {formatDate(message.createdAt)}.</span></td></tr>}</React.Fragment>; })}
            {!filteredMessages.length && <tr><td className="table-empty" colSpan="7">{data.waMessages.length ? 'Tidak ada riwayat yang cocok dengan pencarian atau filter.' : 'Belum ada riwayat pesan.'}</td></tr>}</tbody>
        </table></div>
        <div className="table-caption">Status Terkirim menunjukkan permintaan berhasil diterima.</div>
      </section>

      {confirmOpen && selectedStudent && selectedInvoice && template && (
        <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !sending && setConfirmOpen(false)}>
          <section className="entity-dialog" role="dialog" aria-modal="true" aria-labelledby="wa-confirm-title">
            <header className="entity-dialog-header">
              <h3 id="wa-confirm-title">Konfirmasi Pengiriman WhatsApp</h3>
              <button className="icon-button" type="button" onClick={() => setConfirmOpen(false)} disabled={sending} aria-label="Tutup dialog"><X size={20} /></button>
            </header>
            <div className="confirmation-content">
              <p>Periksa kembali penerima dan isi pesan sebelum dikirim.</p>
              <dl className="detail-list">
                <div className="detail-item"><dt>Siswa</dt><dd>{selectedStudent.name} ({selectedClass?.name || '-'})</dd></div>
                <div className="detail-item"><dt>Nomor penerima</dt><dd>{normalizedTarget}</dd></div>
                <div className="detail-item"><dt>Periode tagihan</dt><dd>{formatPeriod(selectedInvoice.month, selectedInvoice.year)}</dd></div>
                <div className="detail-item"><dt>Nominal / Sisa</dt><dd>{formatRupiah(selectedInvoice.amount)} / {formatRupiah(getInvoiceBalance(selectedInvoice))}</dd></div>
              </dl>
              <div className="wa-confirm-preview"><strong>Isi pesan yang akan dikirim:</strong><p>{preview}</p></div>
              <p className="wa-hint">Status pengiriman akan diperbarui setelah permintaan diproses.</p>
              <div className="dialog-actions">
                <button className="button button-secondary" type="button" onClick={() => setConfirmOpen(false)} disabled={sending}>Batal</button>
                <button className="button button-primary" type="button" onClick={handleConfirmSend} disabled={sending || !canSend}><Send size={15} />{sending ? 'Mengirim…' : 'Konfirmasi & Kirim'}</button>
              </div>
            </div>
          </section>
        </div>
      )}

      {editingTemplate && <EntityDialog title="Edit Template Notifikasi" initialValue={editingTemplate} error={templateError} fieldErrors={templateFieldErrors} fields={[{ name: 'name', label: 'Nama template' }, { name: 'body', label: 'Isi pesan', type: 'textarea', rows: 6, help: 'Variabel yang tersedia: {nama}, {periode}, {nominal}, {sisa}.' }]} onSave={handleTemplateSave} onClose={() => { setEditingTemplate(null); setTemplateError(''); setTemplateFieldErrors(null); }} />}
      {receiptPreview && <PaymentReceipt transaction={receiptPreview.transaction} invoice={receiptPreview.invoice} student={receiptPreview.student} className={receiptPreview.className} onClose={() => setReceiptPreview(null)} />}
    </div>
  );
}
