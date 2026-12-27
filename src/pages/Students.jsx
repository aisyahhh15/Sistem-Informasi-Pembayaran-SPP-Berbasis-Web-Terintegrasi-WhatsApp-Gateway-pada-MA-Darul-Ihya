import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, RefreshCw, Search } from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import EntityDialog from '../components/ui/EntityDialog';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import Feedback from '../components/ui/Feedback';
import { useToast } from '../components/ui/ToastProvider';
import { useData } from '../app/DataProvider';
import { PAYMENT_SCHEMES } from '../data';
import { api, listAll } from '../services/api';

export default function Students() {
  const { data, saveStudent, deleteStudent, refresh } = useData();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [dialog, setDialog] = useState(null);
  const [dialogError, setDialogError] = useState('');
  const [dialogFieldErrors, setDialogFieldErrors] = useState(null);
  const [selected, setSelected] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [feedbackTone, setFeedbackTone] = useState('success');
  const [pendingDelete, setPendingDelete] = useState(null);
  const [importCandidates, setImportCandidates] = useState([]);
  const [importCandidatesLoading, setImportCandidatesLoading] = useState(true);
  const [importCandidatesError, setImportCandidatesError] = useState('');
  const [candidateSearch, setCandidateSearch] = useState('');
  const [candidateGradeFilter, setCandidateGradeFilter] = useState('all');
  const [candidateStatusFilter, setCandidateStatusFilter] = useState('all');
  const [candidateEdit, setCandidateEdit] = useState(null);
  const [candidateDialogError, setCandidateDialogError] = useState('');
  const [candidateFieldErrors, setCandidateFieldErrors] = useState(null);
  const [candidateDetail, setCandidateDetail] = useState(null);
  const [candidateToConvert, setCandidateToConvert] = useState(null);
  const classById = useMemo(() => Object.fromEntries(data.classes.map((item) => [item.id, item.name])), [data.classes]);
  const refreshCandidates = useCallback(async () => {
    setImportCandidatesLoading(true);
    setImportCandidatesError('');
    try {
      const candidates = await listAll('/student-import-candidates');
      setImportCandidates(candidates);
    } catch (cause) {
      setImportCandidatesError(cause.message || 'Kesalahan tidak diketahui.');
    } finally {
      setImportCandidatesLoading(false);
    }
  }, []);
  useEffect(() => { refreshCandidates(); }, [refreshCandidates]);
  const visibleStudents = data.students.filter((student) => {
    const term = query.trim().toLocaleLowerCase('id-ID');
    const matchesTerm = !term || student.name.toLocaleLowerCase('id-ID').includes(term) || student.nis.includes(term);
    return matchesTerm && (classFilter === 'all' || student.classId === classFilter);
  });
  const visibleCandidates = importCandidates.filter((candidate) => {
    const term = candidateSearch.trim().toLocaleLowerCase('id-ID');
    return (!term || candidate.name.toLocaleLowerCase('id-ID').includes(term))
      && (candidateGradeFilter === 'all' || candidate.gradeLevel === Number(candidateGradeFilter))
      && (candidateStatusFilter === 'all' || candidate.reviewStatus === candidateStatusFilter);
  });
  const fields = [
    { name: 'nis', label: 'NIS', type: 'text', inputMode: 'numeric', maxLength: 20, placeholder: 'Contoh: 00123 atau 26007', help: 'Format teks agar angka nol di depan tetap dipertahankan.' },
    { name: 'name', label: 'Nama siswa', placeholder: 'Nama lengkap', maxLength: 150 },
    { name: 'classId', label: 'Kelas', type: 'select', options: data.classes.map((item) => ({ value: item.id, label: item.name })) },
    { name: 'paymentScheme', label: 'Skema pembayaran', type: 'select', defaultValue: 'Reguler', options: PAYMENT_SCHEMES.map((scheme) => ({ value: scheme, label: scheme })) },
    { name: 'parentWhatsapp', label: 'WhatsApp orang tua', type: 'tel', maxLength: 20, placeholder: '62812… atau 0812…', help: 'Gunakan format 62812… atau 0812… (akan dinormalisasi ke format internasional 62).' },
    { name: 'status', label: 'Status', type: 'select', options: [{ value: 'Aktif', label: 'Aktif' }, { value: 'Nonaktif', label: 'Nonaktif' }] },
  ];

  const openForm = (student = null) => {
    setFeedback('');
    setDialogError('');
    setDialogFieldErrors(null);
    setDialog(student || { status: 'Aktif', classId: data.classes[0]?.id || '', paymentScheme: 'Reguler' });
  };
  const closeDialog = () => {
    setDialog(null);
    setDialogError('');
    setDialogFieldErrors(null);
  };
  const handleSave = async (values) => {
    setDialogError('');
    setDialogFieldErrors(null);
    const nis = values.nis.trim();
    const name = values.name.trim();
    const parentWhatsapp = values.parentWhatsapp.trim();
    const paymentScheme = values.paymentScheme || 'Reguler';
    const localErrors = {};
    if (!nis) localErrors.nis = 'NIS wajib diisi.';
    else if (nis.length > 20) localErrors.nis = 'NIS maksimal 20 karakter.';
    else if (data.students.some((item) => item.nis === nis && item.id !== dialog.id)) {
      localErrors.nis = 'NIS tersebut sudah digunakan oleh siswa lain.';
    }
    if (!name) localErrors.name = 'Nama siswa wajib diisi.';
    else if (name.length > 150) localErrors.name = 'Nama siswa maksimal 150 karakter.';
    if (!values.classId) localErrors.classId = 'Pilih kelas siswa.';
    if (!parentWhatsapp) localErrors.parentWhatsapp = 'Nomor WhatsApp orang tua wajib diisi.';
    if (!dialog.id && !data.sppTariffs.some((tariff) => tariff.status === 'Aktif' && (tariff.scheme || 'Reguler') === paymentScheme)) {
      localErrors.paymentScheme = `Belum ada tarif aktif untuk skema ${paymentScheme}. Tambahkan tarif terlebih dahulu.`;
    }
    if (Object.keys(localErrors).length) {
      setDialogFieldErrors(localErrors);
      setDialogError(Object.values(localErrors).join(' '));
      return;
    }
    try {
      await saveStudent({ ...dialog, ...values, paymentScheme, nis, name, parentWhatsapp });
      closeDialog();
      const msg = dialog.id ? 'Data siswa berhasil diperbarui.' : 'Data siswa berhasil ditambahkan.';
      setFeedbackTone('success');
      setFeedback(msg);
      toast.success(msg);
    } catch (cause) {
      const msg = cause.message || 'Gagal menyimpan data siswa.';
      setDialogFieldErrors(cause.fieldErrors || null);
      setDialogError(msg);
      setFeedbackTone('error');
      setFeedback(msg);
      toast.error(msg);
    }
  };
  const handleDelete = (student) => {
    setPendingDelete(student);
  };
  const openCandidateEdit = (candidate) => {
    setCandidateDialogError('');
    setCandidateFieldErrors(null);
    setCandidateEdit(candidate);
  };
  const saveCandidate = async (values) => {
    setCandidateDialogError('');
    setCandidateFieldErrors(null);
    try {
      await api.update(`/student-import-candidates/${encodeURIComponent(candidateEdit.id)}`, {
        nis: String(values.nis || '').trim(),
        parentWhatsapp: String(values.parentWhatsapp || '').trim(),
        nameReviewed: Boolean(values.nameReviewed),
        verified: Boolean(values.verified),
      });
      await refreshCandidates();
      setCandidateEdit(null);
      toast.success('Data calon siswa berhasil disimpan.');
    } catch (cause) {
      setCandidateDialogError(cause.message || 'Data calon siswa gagal disimpan.');
      setCandidateFieldErrors(cause.fieldErrors || null);
    }
  };
  const convertCandidate = async ({ classId }) => {
    try {
      await api.create(`/student-import-candidates/${encodeURIComponent(candidateToConvert.id)}/convert`, { classId });
      setCandidateToConvert(null);
      await Promise.all([refresh(), refreshCandidates()]);
      setCandidateDetail(null);
      toast.success('Calon siswa menjadi data siswa resmi tanpa membuat tagihan atau transaksi.');
    } catch (cause) {
      toast.error(cause.message || 'Calon siswa belum dapat dikonversi.');
    }
  };
  const confirmDelete = async () => {
    try {
      await deleteStudent(pendingDelete.id);
      const msg = `Data siswa ${pendingDelete.name} berhasil dihapus.`;
      setFeedbackTone('success');
      setFeedback(msg);
      toast.success(msg);
    } catch (cause) {
      setFeedbackTone('error');
      setFeedback(cause.message);
      toast.error(cause.message);
    }
    setPendingDelete(null);
  };

  return (
    <div>
      <PageHeader title="Data Siswa" description="Cari dan kelola data siswa MA Darul Ihya." action={<button className="button button-primary" onClick={() => openForm()} disabled={!data.classes.length} title={!data.classes.length ? 'Tambahkan kelas terlebih dahulu sebelum mendaftarkan siswa.' : undefined}><Plus size={17} /> Tambah Siswa</button>} />
      <Feedback message={feedback} tone={feedbackTone} />
      <div className="page-toolbar" style={{ marginBottom: 14 }}>
        <label className="filter-control" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Search size={16} aria-hidden="true" />
          <input aria-label="Cari nama atau NIS siswa" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari nama atau NIS" style={{ width: '100%', minWidth: 0, border: 0, outline: 0, background: 'transparent' }} />
        </label>
        <select className="filter-control" aria-label="Filter kelas" value={classFilter} onChange={(event) => setClassFilter(event.target.value)}>
          <option value="all">Semua kelas</option>
          {data.classes.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
        </select>
      </div>
      <section className="student-candidates-card table-card" aria-labelledby="student-candidates-title">
        <header className="student-candidates-heading">
          <div>
            <h2 id="student-candidates-title">Nama calon siswa dari workbook</h2>
            <p>Daftar nama untuk ditinjau. Nama di sini belum menjadi data siswa aktif dan belum masuk tagihan atau transaksi.</p>
          </div>
          {!importCandidatesLoading && !importCandidatesError && <span className="status-badge neutral">{visibleCandidates.length} dari {importCandidates.length} nama</span>}
        </header>
        {importCandidatesLoading ? <p className="student-candidates-note" role="status">Memuat daftar nama…</p>
          : importCandidatesError ? <div className="student-candidates-note" role="alert"><p>Daftar calon siswa gagal dimuat: {importCandidatesError}</p><button className="button button-secondary" type="button" onClick={refreshCandidates}><RefreshCw size={15} /> Coba lagi</button></div>
            : <>
            <div className="student-candidate-filters">
              <label className="filter-control"><Search size={15} aria-hidden="true" /><input aria-label="Cari nama calon siswa" value={candidateSearch} onChange={(event) => setCandidateSearch(event.target.value)} placeholder="Cari nama calon siswa" /></label>
              <select className="filter-control" aria-label="Filter kelas calon siswa" value={candidateGradeFilter} onChange={(event) => setCandidateGradeFilter(event.target.value)}>
                <option value="all">Semua kelas</option><option value="12">Kelas 12</option><option value="11">Kelas 11</option><option value="10">Kelas 10</option>
              </select>
              <select className="filter-control" aria-label="Filter status calon siswa" value={candidateStatusFilter} onChange={(event) => setCandidateStatusFilter(event.target.value)}>
                <option value="all">Semua status</option><option>Data sementara</option><option>Belum lengkap</option><option>Perlu tinjauan nama</option><option>Data lengkap</option>
              </select>
            </div>
            <div className="table-scroll student-candidates-scroll">
              <table className="data-table">
                <thead><tr><th>No.</th><th>Nama siswa</th><th>Kelas</th><th>NIS</th><th>Nomor HP wali</th><th>Status data</th><th>Aksi</th></tr></thead>
                <tbody>{visibleCandidates.map((candidate, index) => (
                  <tr key={candidate.id}>
                    <td>{index + 1}</td>
                    <td className="cell-primary">{candidate.name}</td>
                    <td>Kelas {candidate.gradeLevel}</td>
                    <td>{candidate.nis || '-'}</td>
                    <td>{candidate.parentWhatsapp || '-'}</td>
                    <td><span className={`status-badge${candidate.reviewStatus === 'Data lengkap' ? '' : ' neutral'}`}>{candidate.reviewStatus}</span></td>
                    <td><div className="table-actions"><button className="table-action" onClick={() => openCandidateEdit(candidate)} disabled={Boolean(candidate.studentId)}>Edit</button><button className="table-action" onClick={() => setCandidateDetail(candidate)}>Lihat detail</button></div></td>
                  </tr>
                ))}
                  {!visibleCandidates.length && <tr><td className="table-empty" colSpan="7">Tidak ada calon siswa sesuai filter.</td></tr>}
                </tbody>
              </table>
            </div></>}
      </section>
      <div className="table-card">
        <div className="table-scroll">
          <table className="data-table">
            <thead><tr><th>NIS / Nama</th><th>Kelas</th><th>Skema pembayaran</th><th>WhatsApp orang tua</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              {visibleStudents.map((student) => (
                <tr key={student.id}>
                  <td><span className="cell-primary">{student.name}</span><span className="cell-secondary">NIS {student.nis}</span></td>
                  <td>{classById[student.classId] || 'Kelas tidak tersedia'}</td>
                  <td><span className="status-badge neutral">{student.paymentScheme || 'Reguler'}</span></td>
                  <td>{student.parentWhatsapp}</td>
                  <td><span className={`status-badge ${student.status === 'Aktif' ? '' : 'neutral'}`}>{student.status}</span></td>
                  <td><div className="table-actions"><button className="table-action" onClick={() => setSelected(student)}>Detail</button><button className="table-action" onClick={() => openForm(student)}>Edit</button><button className="table-action danger" onClick={() => handleDelete(student)}>Hapus</button></div></td>
                </tr>
              ))}
              {!visibleStudents.length && <tr><td className="table-empty" colSpan="6">{data.students.length ? 'Tidak ada siswa yang cocok dengan pencarian.' : 'Belum ada data siswa.'}</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="table-caption">Menampilkan {visibleStudents.length} dari {data.students.length} siswa. Pastikan nomor WhatsApp wali telah diperiksa sebelum digunakan.</div>
      </div>
      {dialog && <EntityDialog title={dialog.id ? 'Edit Data Siswa' : 'Tambah Siswa'} fields={fields} initialValue={dialog} error={dialogError} fieldErrors={dialogFieldErrors} onSave={handleSave} onClose={closeDialog} />}
      {candidateEdit && <EntityDialog
        title={`Edit calon siswa · Kelas ${candidateEdit.gradeLevel}`}
        fields={[
          { name: 'nis', label: 'NIS resmi', type: 'text', inputMode: 'numeric', maxLength: 20, required: false, placeholder: 'Kosongkan jika belum tersedia', help: 'NIS disimpan sebagai teks; angka nol di depan tetap dipertahankan.' },
          { name: 'parentWhatsapp', label: 'Nomor WhatsApp wali', type: 'tel', maxLength: 20, required: false, placeholder: 'Kosongkan jika belum tersedia' },
          ...(candidateEdit.nameReviewRequired ? [{ name: 'nameReviewed', label: 'Nama sudah ditinjau operator', type: 'checkbox', defaultValue: false }] : []),
          { name: 'verified', label: 'Verifikasi bahwa data wajib sudah benar', type: 'checkbox', defaultValue: false, help: 'Verifikasi hanya dapat disimpan setelah NIS dan nomor WhatsApp wali diisi.' },
        ]}
        initialValue={{ nis: candidateEdit.nis || '', parentWhatsapp: candidateEdit.parentWhatsapp || '', nameReviewed: false, verified: Boolean(candidateEdit.verifiedAt) }}
        error={candidateDialogError} fieldErrors={candidateFieldErrors} onSave={saveCandidate} onClose={() => setCandidateEdit(null)}
      />}
      {candidateDetail && <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setCandidateDetail(null)}>
        <section className="entity-dialog" role="dialog" aria-modal="true" aria-labelledby="candidate-detail-title">
          <header className="entity-dialog-header"><h3 id="candidate-detail-title">Detail calon siswa</h3><button className="icon-button" onClick={() => setCandidateDetail(null)} aria-label="Tutup detail">×</button></header>
          <dl className="detail-list">
            <div className="detail-item"><dt>Nama</dt><dd>{candidateDetail.name}</dd></div>
            <div className="detail-item"><dt>Kelas dari workbook</dt><dd>Kelas {candidateDetail.gradeLevel}</dd></div>
            <div className="detail-item"><dt>NIS</dt><dd>{candidateDetail.nis || '-'}</dd></div>
            <div className="detail-item"><dt>Nomor WhatsApp wali</dt><dd>{candidateDetail.parentWhatsapp || '-'}</dd></div>
            <div className="detail-item"><dt>Status data</dt><dd>{candidateDetail.reviewStatus}</dd></div>
            <div className="detail-item"><dt>Sumber</dt><dd>{candidateDetail.sourceSheet}, baris {candidateDetail.sourceRow}</dd></div>
            <div className="detail-item"><dt>Verifikasi operator</dt><dd>{candidateDetail.verifiedAt ? 'Terverifikasi' : 'Belum diverifikasi'}</dd></div>
            {candidateDetail.studentId && <div className="detail-item"><dt>ID siswa resmi</dt><dd>{candidateDetail.studentId}</dd></div>}
          </dl>
          <div className="dialog-actions">
            <button className="button button-secondary" onClick={() => setCandidateDetail(null)}>Tutup</button>
            {candidateDetail.verifiedAt && candidateDetail.nis && candidateDetail.parentWhatsapp && !candidateDetail.studentId && <button className="button button-primary" onClick={() => { setCandidateToConvert(candidateDetail); setCandidateDetail(null); }}>Konversi ke siswa resmi</button>}
          </div>
        </section>
      </div>}
      {candidateToConvert && <EntityDialog
        title="Konversi menjadi siswa resmi"
        fields={[{ name: 'classId', label: 'Kelas aplikasi', type: 'select', options: data.classes.map((klass) => ({ value: klass.id, label: klass.name })) }]}
        initialValue={{ classId: data.classes.find((klass) => klass.name.toLocaleUpperCase('id-ID').startsWith(candidateToConvert.gradeLevel === 12 ? 'XII' : candidateToConvert.gradeLevel === 11 ? 'XI' : 'X'))?.id || data.classes[0]?.id || '' }}
        error={!data.classes.length ? 'Buat kelas aplikasi terlebih dahulu.' : ''}
        onSave={convertCandidate} onClose={() => setCandidateToConvert(null)}
      />}
      {pendingDelete && (
        <ConfirmDialog
          title="Hapus data siswa?"
          message="Data siswa akan dihapus secara permanen jika tidak memiliki tagihan atau riwayat pesan terkait."
          details={[
            { label: 'Nama siswa', value: pendingDelete.name },
            { label: 'NIS', value: pendingDelete.nis },
            { label: 'Kelas', value: classById[pendingDelete.classId] || '-' },
          ]}
          confirmText="Hapus siswa"
          onConfirm={confirmDelete}
          onCancel={() => setPendingDelete(null)}
        />
      )}
      {selected && (
        <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setSelected(null)}>
          <section className="entity-dialog" role="dialog" aria-modal="true" aria-labelledby="student-detail-title">
            <header className="entity-dialog-header"><h3 id="student-detail-title">Detail Siswa</h3><button className="icon-button" onClick={() => setSelected(null)} aria-label="Tutup detail">×</button></header>
            <dl className="detail-list">
              <div className="detail-item"><dt>Nama</dt><dd>{selected.name}</dd></div><div className="detail-item"><dt>NIS</dt><dd>{selected.nis}</dd></div>
              <div className="detail-item"><dt>Kelas</dt><dd>{classById[selected.classId] || 'Tidak tersedia'}</dd></div><div className="detail-item"><dt>Skema pembayaran</dt><dd>{selected.paymentScheme || 'Reguler'}</dd></div><div className="detail-item"><dt>Status</dt><dd>{selected.status}</dd></div>
              <div className="detail-item"><dt>WhatsApp orang tua</dt><dd>{selected.parentWhatsapp}</dd></div>
            </dl>
          </section>
        </div>
      )}
    </div>
  );
}
