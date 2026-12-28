import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import EntityDialog from '../components/ui/EntityDialog';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import Feedback from '../components/ui/Feedback';
import { useToast } from '../components/ui/ToastProvider';
import { useData } from '../app/DataProvider';

export default function Classes({ readOnly = false }) {
  const { data, saveClass, deleteClass } = useData();
  const toast = useToast();
  const [dialog, setDialog] = useState(null);
  const [dialogError, setDialogError] = useState('');
  const [dialogFieldErrors, setDialogFieldErrors] = useState(null);
  const [feedback, setFeedback] = useState('');
  const [feedbackTone, setFeedbackTone] = useState('success');
  const [pendingDelete, setPendingDelete] = useState(null);
  const fields = [
    { name: 'name', label: 'Nama kelas', placeholder: 'Contoh: X-B' },
    { name: 'homeroomTeacher', label: 'Wali kelas', placeholder: 'Nama wali kelas', required: false },
  ];
  const countFor = (classId) => data.students.filter((student) => student.classId === classId).length;

  const openDialog = (initial) => { setFeedback(''); setDialogError(''); setDialogFieldErrors(null); setDialog(initial); };
  const closeDialog = () => { setDialog(null); setDialogError(''); setDialogFieldErrors(null); };
  const handleSave = async (values) => {
    setDialogError('');
    setDialogFieldErrors(null);
    const normalized = values.name.trim().toLocaleUpperCase('id-ID');
    if (data.classes.some((item) => item.name.toLocaleUpperCase('id-ID') === normalized && item.id !== dialog.id)) {
      setDialogFieldErrors({ name: 'Nama kelas sudah digunakan.' });
      setDialogError('Nama kelas sudah digunakan.');
      return;
    }
    try {
      await saveClass({ ...dialog, ...values, name: normalized, homeroomTeacher: values.homeroomTeacher.trim() });
      const msg = dialog.id ? 'Data kelas berhasil diperbarui.' : 'Data kelas berhasil ditambahkan.';
      closeDialog();
      setFeedbackTone('success');
      setFeedback(msg);
      toast.success(msg);
    } catch (cause) {
      setDialogFieldErrors(cause.fieldErrors || null);
      setDialogError(cause.message);
      setFeedbackTone('error');
      setFeedback(cause.message);
      toast.error(cause.message);
    }
  };
  const handleDelete = (klass) => {
    const count = countFor(klass.id);
    if (count) {
      const msg = `Kelas ${klass.name} masih memiliki ${count} siswa. Pindahkan siswa terlebih dahulu.`;
      setFeedbackTone('error');
      setFeedback(msg);
      toast.warning(msg);
      return;
    }
    setPendingDelete(klass);
  };
  const confirmDelete = async () => {
    try {
      await deleteClass(pendingDelete.id);
      const msg = `Kelas ${pendingDelete.name} berhasil dihapus.`;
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
      <PageHeader title="Data Kelas" description={readOnly ? 'Lihat daftar kelas dan wali kelas. Hak perubahan hanya untuk Bendahara.' : 'Atur daftar kelas dan wali kelas.'} action={!readOnly ? <button className="button button-primary" onClick={() => openDialog({})}><Plus size={17} /> Tambah Kelas</button> : null} />
      <Feedback message={feedback} tone={feedbackTone} />
      <div className="table-card">
        <div className="table-scroll"><table className="data-table">
          <thead><tr><th>Nama kelas</th><th>Wali kelas</th><th>Jumlah siswa</th><th>{readOnly ? 'Informasi' : 'Aksi'}</th></tr></thead>
          <tbody>
            {data.classes.map((klass) => (
              <tr key={klass.id}><td className="cell-primary">{klass.name}</td><td>{klass.homeroomTeacher || 'Belum ditentukan'}</td><td>{countFor(klass.id)} siswa</td>
                <td>{readOnly ? 'Hanya lihat' : <div className="table-actions"><button className="table-action" onClick={() => openDialog(klass)}>Edit</button><button className="table-action danger" onClick={() => handleDelete(klass)}>Hapus</button></div>}</td></tr>
            ))}
            {!data.classes.length && <tr><td className="table-empty" colSpan="4">Belum ada kelas. Tambahkan kelas agar data siswa dapat dikelola.</td></tr>}
          </tbody>
        </table></div>
        <div className="table-caption">Jumlah siswa dihitung langsung dari data master siswa.</div>
      </div>
      {dialog && <EntityDialog title={dialog.id ? 'Edit Kelas' : 'Tambah Kelas'} fields={fields} initialValue={dialog} error={dialogError} fieldErrors={dialogFieldErrors} onSave={handleSave} onClose={closeDialog} />}
      {pendingDelete && (
        <ConfirmDialog
          title="Hapus data kelas?"
          message="Kelas akan dihapus dari data master jika tidak memiliki siswa terdaftar."
          details={[
            { label: 'Nama kelas', value: pendingDelete.name },
            { label: 'Wali kelas', value: pendingDelete.homeroomTeacher || 'Belum ditentukan' },
          ]}
          confirmText="Hapus kelas"
          onConfirm={confirmDelete}
          onCancel={() => setPendingDelete(null)}
        />
      )}
    </div>
  );
}
