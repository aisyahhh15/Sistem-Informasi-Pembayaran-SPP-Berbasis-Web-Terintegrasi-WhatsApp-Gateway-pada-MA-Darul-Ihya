import React, { useMemo, useState } from 'react';
import {
  BadgePercent, CalendarDays, CheckCircle2, GraduationCap, Info,
  Layers3, Plus, Search, Users, Wallet,
} from 'lucide-react';
import EntityDialog from '../components/ui/EntityDialog';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import Feedback from '../components/ui/Feedback';
import { useToast } from '../components/ui/ToastProvider';
import { useData } from '../app/DataProvider';
import { formatRupiah } from '../utils/formatters';
import './SPP.css';

const BASE_START_YEARS = Array.from({ length: 16 }, (_, index) => 2020 + index);

function isValidAcademicYear(value) {
  const match = String(value ?? '').trim().match(/^(\d{4})\/(\d{4})$/);
  if (!match) return false;
  const start = Number(match[1]);
  const end = Number(match[2]);
  return start >= 2000 && start <= 2100 && end === start + 1;
}

export default function SPP({ readOnly = false }) {
  const { data, saveTariff, deleteTariff } = useData();
  const toast = useToast();
  const [dialog, setDialog] = useState(null);
  const [dialogError, setDialogError] = useState('');
  const [dialogFieldErrors, setDialogFieldErrors] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [feedbackTone, setFeedbackTone] = useState('success');
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [schemeFilter, setSchemeFilter] = useState('Semua skema');
  const [query, setQuery] = useState('');

  // Dynamic list of active schemes actually present in stored tariffs (no fake/unused options).
  const activeSchemes = useMemo(() => {
    const schemes = new Set(
      data.sppTariffs
        .filter((tariff) => tariff.status === 'Aktif')
        .map((tariff) => (tariff.scheme || 'Reguler').trim())
        .filter(Boolean),
    );
    if (dialog?.scheme) schemes.add(dialog.scheme);
    if (schemes.size === 0) schemes.add('Reguler');
    return [...schemes].sort((a, b) => a.localeCompare(b, 'id-ID'));
  }, [data.sppTariffs, dialog?.scheme]);

  const filterSchemes = useMemo(() => (
    [...new Set(data.sppTariffs.map((tariff) => tariff.scheme || 'Reguler'))].sort((a, b) => a.localeCompare(b, 'id-ID'))
  ), [data.sppTariffs]);

  const startYearOptions = useMemo(() => {
    const years = new Set(BASE_START_YEARS);
    for (const tariff of data.sppTariffs) {
      const match = String(tariff.schoolYear ?? '').match(/^(\d{4})\/\d{4}$/);
      if (match) years.add(Number(match[1]));
    }
    return [...years].sort((a, b) => a - b);
  }, [data.sppTariffs]);

  const fields = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const schemeField = activeSchemes.length <= 1
      ? {
        name: 'scheme',
        label: 'Skema pembayaran',
        type: 'static',
        defaultValue: activeSchemes[0],
        note: 'Hanya satu skema aktif saat ini.',
      }
      : {
        name: 'scheme',
        label: 'Skema pembayaran',
        type: 'select',
        defaultValue: activeSchemes[0],
        options: activeSchemes.map((scheme) => ({ value: scheme, label: scheme })),
      };
    return [
      {
        name: 'schoolYear',
        label: 'Tahun ajaran',
        type: 'academicYear',
        defaultStartYear: currentYear,
        startYears: startYearOptions,
        help: 'Pilih tahun awal. Tahun akhir otomatis mengikuti tahun awal + 1.',
      },
      schemeField,
      {
        name: 'amount',
        label: 'Nominal SPP per bulan (Rp)',
        type: 'number',
        inputMode: 'numeric',
        min: '1',
        step: '1',
        formatRupiahPreview: true,
        placeholder: '100000',
        help: 'Masukkan bilangan bulat Rupiah tanpa titik/koma (contoh: 100000, 150000, 250000).',
      },
    ];
  }, [activeSchemes, startYearOptions]);

  const activeTariff = data.sppTariffs.find((tariff) => tariff.status === 'Aktif' && (tariff.scheme || 'Reguler') === 'Reguler');
  const visibleTariffs = useMemo(() => {
    const term = query.trim().toLocaleLowerCase('id-ID');
    return data.sppTariffs.filter((tariff) => {
      const scheme = tariff.scheme || 'Reguler';
      const matchesTerm = !term || tariff.schoolYear.toLocaleLowerCase('id-ID').includes(term) || scheme.toLocaleLowerCase('id-ID').includes(term);
      return matchesTerm && (schemeFilter === 'Semua skema' || scheme === schemeFilter);
    });
  }, [data.sppTariffs, query, schemeFilter]);

  const closeDialog = () => {
    setDialog(null);
    setDialogError('');
    setDialogFieldErrors(null);
  };
  const openDialog = (initial) => {
    setFeedback('');
    setDialogError('');
    setDialogFieldErrors(null);
    setDialog(initial);
  };
  const handleSave = async (values) => {
    setDialogError('');
    setDialogFieldErrors(null);
    const year = String(values.schoolYear ?? '').trim();
    const scheme = values.scheme || dialog.scheme || activeSchemes[0] || 'Reguler';
    const rawAmount = String(values.amount ?? '').trim();
    const parsedAmount = /^\d+$/.test(rawAmount) ? Number(rawAmount) : NaN;
    const localErrors = {};
    if (!isValidAcademicYear(year)) {
      localErrors.schoolYear = 'Tahun ajaran harus berformat YYYY/YYYY dengan tahun akhir tepat satu tahun setelah tahun awal (contoh: 2026/2027).';
    } else if (data.sppTariffs.some((item) => item.schoolYear === year && (item.scheme || 'Reguler') === scheme && item.id !== dialog.id)) {
      localErrors.schoolYear = `Tarif skema ${scheme} untuk tahun ajaran ${year} sudah tersedia.`;
    }
    if (!Number.isSafeInteger(parsedAmount) || parsedAmount < 1) {
      localErrors.amount = 'Nominal harus berupa bilangan bulat Rupiah positif tanpa desimal (contoh: 100000).';
    }
    if (Object.keys(localErrors).length) {
      const msg = Object.values(localErrors).join(' ');
      setDialogFieldErrors(localErrors);
      setDialogError(msg);
      toast.error(msg);
      return;
    }
    try {
      await saveTariff({ ...dialog, schoolYear: year, scheme, amount: parsedAmount });
      const msg = dialog.id
        ? `Tarif SPP T.A. ${year} (${scheme}) berhasil diperbarui.`
        : `Tarif SPP T.A. ${year} (${scheme}) berhasil ditambahkan.`;
      closeDialog();
      setFeedbackTone('success');
      setFeedback(msg);
      toast.success(msg);
    } catch (cause) {
      const msg = cause.message || 'Gagal menyimpan tarif SPP.';
      setDialogFieldErrors(cause.fieldErrors || null);
      setDialogError(msg);
      setFeedbackTone('error');
      setFeedback(msg);
      toast.error(msg);
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete || deleteBusy) return;
    setDeleteBusy(true);
    try {
      await deleteTariff(pendingDelete.id);
      const msg = `Tarif SPP T.A. ${pendingDelete.schoolYear} (${pendingDelete.scheme || 'Reguler'}) berhasil dihapus.`;
      setFeedbackTone('success');
      setFeedback(msg);
      toast.success(msg);
    } catch (cause) {
      setFeedbackTone('error');
      setFeedback(cause.message);
      toast.error(cause.message);
    } finally {
      setDeleteBusy(false);
      setPendingDelete(null);
    }
  };

  return (
    <div className="spp-page">
      <header className="spp-page-heading">
        <div>
          <div className="spp-title-line">
            <span className="spp-title-icon"><Wallet size={21} /></span>
            <h1>{readOnly ? 'Informasi Tarif SPP' : 'Edit Tarif dan Skema'}</h1>
          </div>
          <p>{readOnly ? 'Lihat tarif SPP berdasarkan tahun ajaran dan skema. Perubahan tarif hanya dapat dilakukan Bendahara.' : 'Kelola nominal SPP berdasarkan tahun ajaran. Tarif yang sudah dipakai pada tagihan akan tetap tersimpan sebagai nilai historis.'}</p>
        </div>
        {!readOnly && <button className="button button-primary" onClick={() => openDialog({ schoolYear: `${new Date().getFullYear()}/${new Date().getFullYear() + 1}`, scheme: activeSchemes[0], amount: 250000 })}>
          <Plus size={17} /> Tambah Tarif SPP
        </button>}
      </header>

      <Feedback message={feedback} tone={feedbackTone} />

      <section className="spp-summary-grid" aria-label="Ringkasan tarif dan data madrasah">
        <article className="spp-summary-card">
          <div className="spp-summary-top"><span>Tarif SPP aktif</span><span className="spp-summary-icon"><Wallet size={17} /></span></div>
          <strong>{activeTariff ? formatRupiah(activeTariff.amount) : 'Belum diatur'}</strong>
          <small>{activeTariff ? `${activeTariff.schoolYear} · per bulan` : 'Tambahkan tarif untuk memulai'}</small>
        </article>
        <article className="spp-summary-card">
          <div className="spp-summary-top"><span>Siswa terdaftar</span><span className="spp-summary-icon"><Users size={17} /></span></div>
          <strong>{data.students.length}</strong>
          <small>Data siswa dari database</small>
        </article>
        <article className="spp-summary-card">
          <div className="spp-summary-top"><span>Rombongan belajar</span><span className="spp-summary-icon"><GraduationCap size={18} /></span></div>
          <strong>{data.classes.length}</strong>
          <small>Kelas pada data master</small>
        </article>
        <article className="spp-summary-card">
          <div className="spp-summary-top"><span>Skema tarif tersimpan</span><span className="spp-summary-icon"><Layers3 size={17} /></span></div>
          <strong>{data.sppTariffs.length}</strong>
          <small>Tarif menurut tahun ajaran</small>
        </article>
      </section>

      <div className="spp-content-grid">
        <section className="spp-tariff-panel" aria-labelledby="spp-tariff-title">
          <div className="spp-panel-heading">
            <div>
              <h2 id="spp-tariff-title">Daftar Tarif SPP</h2>
              <p>{readOnly ? 'Daftar tarif tersimpan untuk referensi.' : 'Atur nominal tarif untuk tahun ajaran.'}</p>
            </div>
            <span className="spp-record-count">{data.sppTariffs.length} tarif</span>
          </div>

          <div className="spp-table-toolbar">
            <label className="spp-search">
              <Search size={16} aria-hidden="true" />
              <input aria-label="Cari tahun ajaran" placeholder="Cari tahun ajaran..." value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
            {filterSchemes.length > 1 && (
              <select className="spp-scheme-filter" aria-label="Filter skema pembayaran" value={schemeFilter} onChange={(event) => setSchemeFilter(event.target.value)}>
                <option>Semua skema</option>
                {filterSchemes.map((scheme) => <option key={scheme}>{scheme}</option>)}
              </select>
            )}
            <span className="spp-current-year"><CalendarDays size={15} /> T.A. {activeTariff?.schoolYear || 'Belum ditentukan'}</span>
          </div>

          <div className="spp-table-scroll">
            <table className="spp-table">
              <thead><tr><th>Tahun ajaran</th><th>Skema pembayaran</th><th>Nominal per bulan</th><th>Status</th>{!readOnly && <th>Aksi</th>}</tr></thead>
              <tbody>
                {visibleTariffs.map((tariff) => (
                  <tr key={tariff.id}>
                    <td><span className="spp-year-cell"><CalendarDays size={16} />{tariff.schoolYear}</span></td>
                    <td><span className={`spp-scheme-badge scheme-${(tariff.scheme || 'Reguler').toLowerCase().replaceAll(' ', '-')}`}>{tariff.scheme || 'Reguler'}</span></td>
                    <td className="spp-amount-cell">{formatRupiah(tariff.amount)}</td>
                    <td><span className={`spp-status${tariff.status === 'Aktif' ? ' is-active' : ''}`}><CheckCircle2 size={13} />{tariff.status}</span></td>
                    {!readOnly && <td><div className="spp-row-actions"><button type="button" className="table-action" onClick={() => openDialog(tariff)}>Edit</button><button type="button" className="table-action danger" onClick={() => setPendingDelete(tariff)}>Hapus</button></div></td>}
                  </tr>
                ))}
                {!visibleTariffs.length && <tr><td className="spp-empty" colSpan={readOnly ? 4 : 5}>{data.sppTariffs.length ? 'Tidak ada tarif yang cocok.' : 'Belum ada tarif. Tambahkan tarif agar tagihan siswa baru dapat dibuat.'}</td></tr>}
              </tbody>
            </table>
          </div>
          <footer className="spp-table-footer">Menampilkan {visibleTariffs.length} dari {data.sppTariffs.length} tarif. {readOnly ? 'Mode hanya lihat.' : 'Perubahan hanya berlaku untuk tagihan baru.'}</footer>
        </section>

        <aside className="spp-scheme-panel" aria-labelledby="spp-scheme-title">
          <div className="spp-scheme-heading">
            <span className="spp-scheme-icon"><BadgePercent size={19} /></span>
            <div><h2 id="spp-scheme-title">Skema Beasiswa PIP</h2><p>Informasi program bantuan</p></div>
          </div>
          <div className="spp-scheme-note">
            <Info size={17} />
            <p>Beasiswa PIP adalah bantuan pendidikan untuk siswa yang memenuhi ketentuan program. Pengelolaan penerima dan pencairan bantuan tidak dilakukan melalui pengaturan tarif SPP ini.</p>
          </div>
          <div className="spp-scheme-detail">
            <span>Status tagihan</span>
            <strong>Informasi saja</strong>
          </div>
          <div className="spp-scheme-footnote">Nominal tarif SPP dan tagihan siswa tidak otomatis berubah karena informasi bantuan PIP.</div>
        </aside>
      </div>

      <div className="spp-history-note"><Info size={16} /><span>Tarif historis pada tagihan yang sudah terbentuk tidak berubah saat tarif baru ditambahkan atau diperbarui.</span></div>

      {dialog && <EntityDialog title={dialog.id ? 'Edit Tarif SPP' : 'Tambah Tarif SPP'} fields={fields} initialValue={dialog} error={dialogError} fieldErrors={dialogFieldErrors} onSave={handleSave} onClose={closeDialog} />}
      {pendingDelete && (
        <ConfirmDialog
          title="Hapus tarif SPP?"
          message="Tarif yang dipilih akan dihapus. Nominal pada tagihan historis tetap dipertahankan."
          details={[
            { label: 'Tahun ajaran', value: pendingDelete.schoolYear },
            { label: 'Skema', value: pendingDelete.scheme || 'Reguler' },
            { label: 'Nominal', value: formatRupiah(pendingDelete.amount) },
          ]}
          confirmText="Hapus tarif"
          busy={deleteBusy}
          onConfirm={confirmDelete}
          onCancel={() => !deleteBusy && setPendingDelete(null)}
        />
      )}
    </div>
  );
}
