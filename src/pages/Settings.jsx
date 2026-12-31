import React, { useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, KeyRound, Pencil, ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react';
import PageHeader from '../components/layout/PageHeader';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import Feedback from '../components/ui/Feedback';
import { useToast } from '../components/ui/ToastProvider';
import { useData } from '../app/DataProvider';
import './Settings.css';

const emptyAccount = { name: '', username: '', password: '' };

export default function Settings() {
  const { accounts, adminProfile, refreshAdminData, updateAdminCredentials, updateAdminProfile, createTuAccount, updateTuAccount, deleteTuAccount } = useData();
  const toast = useToast();
  const adminAccount = accounts.find((account) => account.role === 'admin');
  const tuAccounts = useMemo(() => accounts.filter((account) => account.role === 'tu'), [accounts]);
  const [feedback, setFeedback] = useState('');
  const [adminError, setAdminError] = useState('');
  const [accountError, setAccountError] = useState('');
  const [accountForm, setAccountForm] = useState(emptyAccount);
  const [editingId, setEditingId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [showTuPassword, setShowTuPassword] = useState(false);
  const [feedbackTone, setFeedbackTone] = useState('success');
  useEffect(() => { refreshAdminData().catch((cause) => { setFeedbackTone('error'); setFeedback(cause.message); }); }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const username = formData.get('username')?.toString().trim() || '';
    const password = formData.get('password')?.toString() || '';
    const name = formData.get('name')?.toString().trim() || '';
    const email = formData.get('email')?.toString().trim() || '';
    if (username.length < 3) { setAdminError('Username Bendahara minimal 3 karakter.'); return; }
    if (password && password.length < 8) { setAdminError('Kata sandi baru minimal 8 karakter.'); return; }
    if (accounts.some((account) => account.username.toLocaleLowerCase('id-ID') === username.toLocaleLowerCase('id-ID') && account.role !== 'admin')) { setAdminError('Username sudah digunakan akun lain.'); return; }
    if (!name || !email) { setAdminError('Nama bendahara dan email wajib diisi.'); return; }
    try {
      await updateAdminCredentials({ username, password });
      await updateAdminProfile({
        name,
        email,
        defaultPaymentMethod: adminProfile.defaultPaymentMethod || 'Tunai',
        acceptedPaymentMethods: adminProfile.acceptedPaymentMethods || ['Tunai', 'Transfer Bank'],
      });
      form.elements.password.value = '';
      setAdminError('');
      const msg = 'Profil dan akun Bendahara berhasil disimpan ke database.';
      setFeedback(msg);
      toast.success(msg);
    } catch (cause) { setAdminError(cause.message); toast.error(cause.message); }
  };

  const resetAccountForm = () => { setAccountForm(emptyAccount); setEditingId(null); setAccountError(''); };
  const handleAccountSubmit = async (event) => {
    event.preventDefault();
    const username = accountForm.username.trim();
    const name = accountForm.name.trim();
    const password = accountForm.password;
    if (username.length < 3 || !name) { setAccountError('Nama dan username TU wajib diisi; username minimal 3 karakter.'); return; }
    if (!editingId && password.length < 8) { setAccountError('Kata sandi akun baru minimal 8 karakter.'); return; }
    if (password && password.length < 8) { setAccountError('Kata sandi baru minimal 8 karakter.'); return; }
    const duplicate = accounts.some((account) => account.id !== editingId && account.username.toLocaleLowerCase('id-ID') === username.toLocaleLowerCase('id-ID'));
    if (duplicate) { setAccountError('Username sudah dipakai. Gunakan username lain.'); return; }
    try {
      if (editingId) await updateTuAccount(editingId, { username, name, password });
      else await createTuAccount({ username, name, password });
      const msg = editingId ? 'Akun Tata Usaha berhasil diperbarui.' : 'Akun Tata Usaha berhasil dibuat.';
      setFeedback(msg);
      toast.success(msg);
      resetAccountForm();
    } catch (cause) { setAccountError(cause.message); toast.error(cause.message); }
  };

  const editAccount = (account) => {
    setEditingId(account.id);
    setAccountForm({ name: account.name, username: account.username, password: '' });
    setAccountError('');
    setFeedback('');
  };

  const removeAccount = (account) => {
    setPendingDelete(account);
  };
  const confirmDeleteAccount = async () => {
    try {
      await deleteTuAccount(pendingDelete.id);
      if (editingId === pendingDelete.id) resetAccountForm();
      const msg = `Akun ${pendingDelete.username} berhasil dihapus.`;
      setFeedback(msg);
      toast.success(msg);
    } catch (cause) { setFeedback(cause.message); toast.error(cause.message); }
    setPendingDelete(null);
  };

  return <div>
    <PageHeader title="Pengaturan & Kelola Akun" description="Kelola profil aplikasi dan akun server Bendahara/Tata Usaha." />
    <Feedback message={feedback} tone={feedbackTone} />
    <section className="content-card settings-card settings-account-card">
      <div className="payment-card-heading"><KeyRound size={19} color="var(--primary-600)" /><div><h3>Profil dan Akun Bendahara</h3><p>Akun utama memiliki akses pengelolaan sistem dan akun Tata Usaha.</p></div></div>
      <form className="settings-form" key={`${adminAccount?.id || ''}-${adminProfile.name}-${adminProfile.email}`} onSubmit={handleSubmit}>
        <div className="settings-profile-grid">
          <div className="field"><label htmlFor="settings-name">Nama bendahara</label><input id="settings-name" name="name" type="text" defaultValue={adminProfile.name} required /></div>
          <div className="field"><label htmlFor="settings-email">Email Bendahara</label><input id="settings-email" name="email" type="email" defaultValue={adminProfile.email} required /></div>
        </div>
        <div className="settings-profile-grid">
          <div className="field"><label htmlFor="settings-username">Username Bendahara</label><input id="settings-username" name="username" type="text" minLength="3" defaultValue={adminAccount?.username || ''} required /></div>
          <div className="field"><label htmlFor="settings-password">Kata sandi baru Bendahara</label><div className="settings-password-wrap"><input id="settings-password" name="password" type={showAdminPassword ? 'text' : 'password'} minLength="8" placeholder="Kosongkan untuk mempertahankan saat ini" /><button className="settings-password-toggle" type="button" aria-label={showAdminPassword ? 'Sembunyikan kata sandi Bendahara' : 'Tampilkan kata sandi Bendahara'} aria-pressed={showAdminPassword} onClick={() => setShowAdminPassword((visible) => !visible)}>{showAdminPassword ? <EyeOff size={19} /> : <Eye size={19} />}</button></div><span className="field-help">Minimal 8 karakter jika diubah.</span></div>
        </div>
        <Feedback message={adminError} tone="error" />
        <button className="button button-primary" type="submit">Simpan Profil Bendahara</button>
      </form>
    </section>

    <section className="content-card settings-card tu-account-card">
      <div className="payment-card-heading"><Users size={19} color="var(--primary-600)" /><div><h3>Akun Tata Usaha</h3><p>TU dapat membuka tugas administrasi harian, tanpa menu konfigurasi Bendahara.</p></div><span className="account-count-badge">{tuAccounts.length} akun</span></div>
      <form className="tu-account-form" onSubmit={handleAccountSubmit}>
        <div className="tu-account-form-title"><UserPlus size={16} /><strong>{editingId ? 'Edit akun Tata Usaha' : 'Buat akun Tata Usaha'}</strong></div>
        <div className="tu-account-fields">
          <div className="field"><label htmlFor="tu-account-name">Nama petugas</label><input id="tu-account-name" autoComplete="off" value={accountForm.name} onChange={(event) => setAccountForm((current) => ({ ...current, name: event.target.value }))} placeholder="Contoh: Petugas TU 01" required /></div>
          <div className="field"><label htmlFor="tu-account-username">Username</label><input id="tu-account-username" autoComplete="off" minLength="3" value={accountForm.username} onChange={(event) => setAccountForm((current) => ({ ...current, username: event.target.value }))} placeholder="Username masuk" required /></div>
          <div className="field"><label htmlFor="tu-account-password">{editingId ? 'Kata sandi baru (opsional)' : 'Kata sandi'}</label><div className="settings-password-wrap"><input id="tu-account-password" type={showTuPassword ? 'text' : 'password'} autoComplete="new-password" minLength="8" value={accountForm.password} onChange={(event) => setAccountForm((current) => ({ ...current, password: event.target.value }))} placeholder={editingId ? 'Kosongkan untuk tetap sama' : 'Minimal 8 karakter'} required={!editingId} /><button className="settings-password-toggle" type="button" aria-label={showTuPassword ? 'Sembunyikan kata sandi TU' : 'Tampilkan kata sandi TU'} aria-pressed={showTuPassword} onClick={() => setShowTuPassword((visible) => !visible)}>{showTuPassword ? <EyeOff size={19} /> : <Eye size={19} />}</button></div></div>
        </div>
        <Feedback message={accountError} tone="error" />
        <div className="account-form-actions"><button className="button button-primary" type="submit">{editingId ? 'Simpan Perubahan' : 'Buat Akun TU'}</button>{editingId && <button className="button button-secondary" type="button" onClick={resetAccountForm}>Batal</button>}</div>
      </form>
      <div className="tu-account-list" aria-label="Daftar akun Tata Usaha">
        {tuAccounts.map((account) => <article className="tu-account-row" key={account.id}>
          <div className="tu-account-avatar" aria-hidden="true">{account.name.trim().slice(0, 1).toLocaleUpperCase('id-ID')}</div>
          <div className="tu-account-info"><strong>{account.name}</strong><span>{account.username} · Tata Usaha</span></div>
          <div className="tu-account-actions"><button className="table-action" type="button" onClick={() => editAccount(account)} aria-label={`Edit akun ${account.username}`}><Pencil size={15} /> Edit</button><button className="table-action danger" type="button" onClick={() => removeAccount(account)} aria-label={`Hapus akun ${account.username}`}><Trash2 size={15} /> Hapus</button></div>
        </article>)}
        {!tuAccounts.length && <p className="tu-account-empty">Belum ada akun TU tambahan. Buat akun melalui formulir di atas.</p>}
      </div>
      <div className="settings-demo-note"><ShieldCheck size={16} /><span>Akun dan kata sandi dikelola di server. Kata sandi disimpan dalam bentuk hash dan tidak ditampilkan kembali.</span></div>
    </section>
    {pendingDelete && (
      <ConfirmDialog
        title="Hapus akun Tata Usaha?"
        message="Akun yang dihapus tidak dapat digunakan lagi untuk masuk ke aplikasi."
        details={[
          { label: 'Nama petugas', value: pendingDelete.name },
          { label: 'Username', value: pendingDelete.username },
        ]}
        confirmText="Hapus akun"
        onConfirm={confirmDeleteAccount}
        onCancel={() => setPendingDelete(null)}
      />
    )}
  </div>;
}
