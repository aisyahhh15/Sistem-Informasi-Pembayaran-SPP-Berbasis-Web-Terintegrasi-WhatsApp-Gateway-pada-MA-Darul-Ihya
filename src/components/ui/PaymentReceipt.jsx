import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Info, Printer, X } from 'lucide-react';
import { formatDate, formatPeriod, formatRupiah, getInvoiceBalance, terbilang } from '../../utils/formatters';
import { displayTransactionNumbers } from '../../utils/transactionNumber';
import { useToast } from './ToastProvider';
import { useData } from '../../app/DataProvider';

const SCHOOL_IDENTITY = Object.freeze({
  foundation: 'YAYASAN DARUL IHYA CIOMAS',
  name: 'MADRASAH ALIYAH DARUL IHYA',
  address: 'Laladon Sukajaya RT. 01/02 Pagelaran Ciomas Bogor Telp. (0251) 8631581',
  email: 'masdarulihya@gmail.com',
  website: 'masdarulihya.blogspot.com',
  nsm: '131232010060',
  npsn: '20280139',
  city: 'Ciomas, Bogor',
  logoSrc: '/logo-ma-darul-ihya.png',
});

export default function PaymentReceipt({ transaction, student, className, invoice, onClose }) {
  const [feedback, setFeedback] = useState('');
  const [logoFailed, setLogoFailed] = useState(false);
  const { adminProfile } = useData();
  const toast = useToast();

  const printReceipt = async () => {
    const pageStyle = document.createElement('style');
    pageStyle.dataset.receiptPrint = 'true';
    pageStyle.textContent = '@page { size: A4 portrait; margin: 10mm; }';
    document.head.appendChild(pageStyle);
    const cleanup = () => {
      pageStyle.remove();
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup, { once: true });
    const logo = document.querySelector('.receipt-print-content .receipt-logo-img');
    if (logo && !logo.complete) {
      await new Promise((resolve) => {
        logo.addEventListener('load', resolve, { once: true });
        logo.addEventListener('error', resolve, { once: true });
      });
    }
    if (logo?.decode) await logo.decode().catch(() => {});
    await document.fonts?.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    window.print();
  };

  const balanceAfter = Number(transaction.balanceAfter ?? (invoice ? getInvoiceBalance(invoice) : 0));
  const balanceBefore = Number(transaction.balanceBefore ?? (balanceAfter + Number(transaction.amount || 0)));
  const isPaidFull = balanceAfter === 0 || invoice?.status === 'paid';
  const statusLabel = isPaidFull ? 'LUNAS' : 'PEMBAYARAN SEBAGIAN';
  const periodLabel = transaction.rapelPeriods?.length
    ? transaction.rapelPeriods.join(', ')
    : invoice
      ? formatPeriod(invoice.month, invoice.year)
      : '-';
  const breakdown = Array.isArray(transaction.rapelBreakdown) && transaction.rapelBreakdown.length
    ? transaction.rapelBreakdown
    : invoice
      ? [{ period: formatPeriod(invoice.month, invoice.year), amount: Number(transaction.amount || 0) }]
      : [];

  const handlePrint = () => {
    toast.info('Dialog cetak kwitansi dibuka.');
    printReceipt();
  };

  const handlePrintPdf = () => {
    const msg = 'Pilih tujuan "Simpan sebagai PDF" pada dialog cetak. Ukuran kertas diatur ke A5 portrait.';
    setFeedback(msg);
    toast.info(msg);
    window.setTimeout(printReceipt, 120);
  };

  return createPortal((
    <div className="dialog-backdrop receipt-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="receipt-dialog" role="dialog" aria-modal="true" aria-labelledby="receipt-title">
        <div className="receipt-screen-actions">
          <button type="button" className="button button-secondary" onClick={handlePrint}><Printer size={16} /> Cetak Bukti</button>
          <button type="button" className="button button-secondary" onClick={handlePrintPdf}><Download size={16} /> Unduh PDF</button>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Tutup bukti"><X size={20} /></button>
        </div>
        {feedback && <div className="receipt-feedback" role="status"><Info size={16} aria-hidden="true" /><span>{feedback}</span></div>}
        <article className={`receipt-print-content${breakdown.length > 12 ? ' is-compact' : ''}`}>
          <header className="receipt-letterhead" aria-label="Kop surat MA Darul Ihya">
            <div className="receipt-letterhead-main">
              <div className="receipt-logo-box">
                {!logoFailed ? (
                  <img
                    src={SCHOOL_IDENTITY.logoSrc}
                    alt="Logo MA Darul Ihya"
                    className="receipt-logo-img"
                    onError={() => setLogoFailed(true)}
                  />
                ) : (
                  <div className="receipt-mark" aria-hidden="true">DI</div>
                )}
              </div>
              <div className="receipt-letterhead-copy">
                <span className="receipt-foundation">{SCHOOL_IDENTITY.foundation}</span>
                <h2 id="receipt-title" className="receipt-school-name">{SCHOOL_IDENTITY.name}</h2>
                <p>{SCHOOL_IDENTITY.address}</p>
                <p>email : {SCHOOL_IDENTITY.email} &nbsp; web : {SCHOOL_IDENTITY.website}</p>
              </div>
            </div>
            <div className="receipt-id-bar">
              <span>NSM : {SCHOOL_IDENTITY.nsm}</span>
              <span>NPSN : {SCHOOL_IDENTITY.npsn}</span>
            </div>
          </header>

          <div className="receipt-doc-heading">
            <h3>BUKTI PEMBAYARAN SPP</h3>
            <span className={`receipt-status-pill${isPaidFull ? ' is-paid' : ' is-partial'}`}>{statusLabel}</span>
          </div>

          <dl className="receipt-details">
            <div><dt>No. transaksi</dt><dd>{displayTransactionNumbers(transaction)}</dd></div>
            <div><dt>Tanggal transaksi</dt><dd>{formatDate(transaction.date)}</dd></div>
            <div><dt>Nama siswa</dt><dd>{student?.name || 'Siswa'}</dd></div>
            <div><dt>NIS</dt><dd>{student?.nis || '-'}</dd></div>
            <div><dt>Kelas</dt><dd>{className || '-'}</dd></div>
            <div><dt>Metode pembayaran</dt><dd>{transaction.method || 'Tunai'}</dd></div>
            <div className="receipt-detail-wide"><dt>Periode dibayar</dt><dd>{periodLabel}</dd></div>
            <div><dt>Nominal transaksi</dt><dd className="receipt-highlight-amount">{formatRupiah(transaction.amount)}</dd></div>
            <div><dt>Status pembayaran</dt><dd>{statusLabel}</dd></div>
            <div className="receipt-detail-wide"><dt>Terbilang</dt><dd className="receipt-terbilang">{terbilang(transaction.amount)} rupiah</dd></div>
          </dl>

          {breakdown.length > 0 && (
            <section className="receipt-allocation" aria-label="Rincian alokasi pembayaran">
              <h4>Rincian Alokasi Pembayaran</h4>
              <table>
                <thead>
                  <tr><th>No.</th><th>Periode Tagihan</th><th className="amount-cell">Nominal Dialokasikan</th></tr>
                </thead>
                <tbody>
                  {breakdown.map((item, idx) => (
                    <tr key={`${item.period}-${idx}`}>
                      <td>{idx + 1}</td>
                      <td>{item.period}</td>
                      <td className="amount-cell">{formatRupiah(item.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          <div className="receipt-balance-summary">
            <div><span>Total tunggakan sebelum pembayaran</span><strong>{formatRupiah(balanceBefore)}</strong></div>
            <div><span>Total dibayarkan pada transaksi ini</span><strong>{formatRupiah(transaction.amount)}</strong></div>
            <div className="is-final"><span>Sisa tunggakan setelah pembayaran</span><strong>{formatRupiah(balanceAfter)}</strong></div>
          </div>

          <div className="receipt-signature">
            <div className="receipt-sig-note">
              <span>Keterangan:</span>
              <small>Bukti pembayaran ini diterbitkan secara resmi oleh {SCHOOL_IDENTITY.name} Ciomas Bogor.</small>
              <small>Simpan bukti transaksi ini sesuai prosedur administrasi madrasah.</small>
            </div>
            <div className="receipt-sig-box">
              <span>{SCHOOL_IDENTITY.city}, {formatDate(transaction.date)}</span>
              <small>Bendahara / Petugas Penerima,</small>
              <div className="receipt-sig-space" aria-hidden="true" />
              <strong>{transaction.recordedBy || adminProfile.name}</strong>
              <small>MA Darul Ihya</small>
            </div>
          </div>
        </article>
      </section>
    </div>
  ), document.body);
}
