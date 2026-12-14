import React from 'react';
import { Download, Printer, X } from 'lucide-react';
import { formatDate, formatPeriod, formatRupiah, getInvoiceBalance, terbilang } from '../../utils/formatters';
import madrasahLogo from '../../assets/darul-ihya-logo.jpg';
import { useToast } from './ToastProvider';

export default function PaymentReceipt({ transaction, student, className, invoice, onClose }) {
  const { notify } = useToast();
  const balanceAfter = transaction.balanceAfter ?? (invoice ? getInvoiceBalance(invoice) : null);
  const paymentStatus = balanceAfter == null
    ? transaction.status || 'STATUS TIDAK TERSEDIA'
    : Number(balanceAfter) <= 0 ? 'LUNAS' : 'PEMBAYARAN SEBAGIAN';
  return (
    <div className="dialog-backdrop receipt-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="receipt-dialog" role="dialog" aria-modal="true" aria-labelledby="receipt-title">
        <div className="receipt-screen-actions">
          <button className="button button-secondary" onClick={() => { notify('Kuitansi siap dicetak. Dialog cetak browser akan dibuka.', 'info'); window.print(); }}><Printer size={16} /> Cetak Bukti</button>
          <button className="button button-secondary" onClick={() => notify('Unduh PDF belum tersedia. Gunakan Cetak Bukti untuk menyimpan melalui dialog cetak browser.', 'warning')}><Download size={16} /> Unduh PDF (Belum tersedia)</button>
          <button className="icon-button" onClick={onClose} aria-label="Tutup bukti"><X size={20} /></button>
        </div>
        <article className="receipt-print-content">
          <header className="receipt-heading">
            <img className="receipt-logo" src={madrasahLogo} alt="Logo MA Darul Ihya" />
            <div className="receipt-letterhead">
              <p className="receipt-foundation">Yayasan Darul Ihya Ciomas</p>
              <h2 id="receipt-title">Madrasah Aliyah Darul Ihya</h2>
              <p>Laladon Sukajaya RT. 01/02, Pagelaran, Ciomas, Bogor</p>
              <p>Telp. (0251) 8631581 · masdarulihya@ymail.com</p>
              <p>masdarulihya.blogspot.com · NSM 131232010060 · NPSN 20280139</p>
            </div>
          </header>
          <div className="receipt-title-block"><h3>BUKTI PEMBAYARAN SPP</h3><span className="receipt-status">{paymentStatus}</span></div>
          <dl className="receipt-details">
            <div><dt>No. transaksi</dt><dd>{transaction.id}</dd></div>
            <div><dt>Tanggal</dt><dd>{formatDate(transaction.date)}</dd></div>
            <div><dt>Nama siswa</dt><dd>{student?.name || '-'}</dd></div>
            <div><dt>NIS / Kelas</dt><dd>{student?.nis || '-'} / {className || '-'}</dd></div>
            <div><dt>Bulan dibayar</dt><dd>{transaction.rapelPeriods?.length ? transaction.rapelPeriods.join(', ') : invoice ? formatPeriod(invoice.month, invoice.year) : '-'}</dd></div>
            <div><dt>Nominal transaksi</dt><dd>{formatRupiah(transaction.amount)}</dd></div>
            {transaction.rapelBreakdown?.length > 1 && <div><dt>Rincian rapel</dt><dd>{transaction.rapelBreakdown.map((item) => `${item.period}: ${formatRupiah(item.amount)}`).join(' · ')}</dd></div>}
            <div><dt>Terbilang</dt><dd>{terbilang(transaction.amount)} rupiah</dd></div>
            <div><dt>Metode pembayaran</dt><dd>{transaction.method || '-'}</dd></div>
            <div><dt>Sisa tagihan setelah transaksi</dt><dd>{balanceAfter == null ? '-' : formatRupiah(balanceAfter)}</dd></div>
          </dl>
          <div className="receipt-signature"><div><span>Diterima oleh,</span><strong>{transaction.recordedBy || '-'}</strong><small>Bendahara MA Darul Ihya</small></div><div><span>Tanggal cetak</span><strong>{formatDate(new Date())}</strong></div></div>
        </article>
      </section>
    </div>
  );
}
