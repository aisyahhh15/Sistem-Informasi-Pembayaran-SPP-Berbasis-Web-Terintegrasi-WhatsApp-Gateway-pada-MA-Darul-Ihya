import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BadgeCheck, BookOpenCheck, CheckCircle2, Eye, EyeOff,
  GraduationCap, Landmark, LockKeyhole, LogIn, MessageCircle, ReceiptText,
  ShieldCheck, UserRound,
} from 'lucide-react';
import { useData } from '../app/DataProvider';
import { api, apiRequest, setAccessToken } from '../services/api';
import { getCurrentPeriod } from '../data';
import Feedback from '../components/ui/Feedback';
import './Login.css';

const roles = [
  { id: 'admin', label: 'Bendahara', Icon: Landmark },
  { id: 'tu', label: 'Tata Usaha', Icon: BadgeCheck },
];

export default function Login({ onLogin }) {
  const navigate = useNavigate();
  const { data, refresh } = useData();
  const currentPeriod = getCurrentPeriod();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [selectedRole, setSelectedRole] = useState('admin');
  const [showPassword, setShowPassword] = useState(false);

  // Additive password recovery state; the existing JWT login handler is unchanged.
  const [forgotMode, setForgotMode] = useState(false);
  const [resetStep, setResetStep] = useState('request');
  const [resetUsername, setResetUsername] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetMessage, setResetMessage] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  const requestPasswordOtp = async (event) => {
    event.preventDefault();
    setResetBusy(true);
    setResetError('');
    setResetMessage('');
    try {
      await apiRequest('/auth/password-reset/request', {
        method: 'POST', body: { username: resetUsername.trim() }, auth: false,
      });
      setResetStep('confirm');
      setResetMessage('Jika akun dan nomor WhatsApp pemulihan terdaftar, kode OTP akan dikirim ke nomor tersebut.');
    } catch (cause) {
      setResetError(cause.message || 'Permintaan OTP belum berhasil. Silakan coba lagi.');
    } finally {
      setResetBusy(false);
    }
  };

  const confirmPasswordReset = async (event) => {
    event.preventDefault();
    setResetBusy(true);
    setResetError('');
    setResetMessage('');
    try {
      await apiRequest('/auth/password-reset/confirm', {
        method: 'POST',
        body: { username: resetUsername.trim(), otp: resetOtp, newPassword },
        auth: false,
      });
      setResetStep('done');
      setResetOtp('');
      setNewPassword('');
      setResetMessage('Kata sandi berhasil diperbarui. Silakan masuk menggunakan kata sandi baru.');
    } catch (cause) {
      setResetError(cause.message || 'OTP tidak valid atau sudah kedaluwarsa.');
    } finally {
      setResetBusy(false);
    }
  };

  const openPasswordReset = () => {
    setResetUsername('');
    setResetOtp('');
    setNewPassword('');
    setShowResetPassword(false);
    setResetStep('request');
    setResetMessage('');
    setResetError('');
    setForgotMode(true);
  };

  const closePasswordReset = () => {
    setForgotMode(false);
    setResetMessage('');
    setResetError('');
  };


  const handleLogin = async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const username = formData.get('username')?.toString().trim() || '';
    const password = formData.get('password')?.toString() || '';
    setBusy(true);
    try {
      const result = await api.login({ username, password });
      setAccessToken(result.accessToken);
      await refresh();
      setError('');
      if (result.user.role !== selectedRole) {
        setAccessToken(null);
        throw new Error('Akun ini tidak memiliki role yang dipilih.');
      }
      onLogin({ ...result.user, name: result.user.displayName });
      navigate('/');
    } catch (cause) { setError(cause.message); }
    finally { setBusy(false); }
  };

  return (
    <main className="login-page">
      <section className="login-story" aria-label="Informasi MA Darul Ihya">
        <div className="login-orb login-orb-top" aria-hidden="true" />
        <div className="login-orb login-orb-bottom" aria-hidden="true" />
        <div className="login-story-content">
          <header className="login-brand">
            <div className="login-brand-mark"><GraduationCap size={30} strokeWidth={1.8} /></div>
            <div>
              <h1>MA Darul Ihya</h1>
              <p>Madrasah Aliyah Darul Ihya</p>
            </div>
          </header>
          <div className="login-period"><span className="login-status-dot" />Periode aktif · {currentPeriod.label}</div>

          <div className="login-intro">
            <div className="login-trust-label"><ShieldCheck size={16} />Amanah &amp; Akuntabel</div>
            <h2>Sistem Informasi Pembayaran SPP</h2>
            <p>Kelola administrasi keuangan madrasah dengan pencatatan yang rapi, transparan, dan mudah ditinjau.</p>
          </div>

          <div className="login-feature-grid">
            <div className="login-feature-card">
              <span className="login-feature-icon"><MessageCircle size={20} /></span>
              <div><strong>Notifikasi WhatsApp</strong><span>Status koneksi gateway ditampilkan di aplikasi</span></div>
            </div>
            <div className="login-feature-card">
              <span className="login-feature-icon"><ReceiptText size={20} /></span>
              <div><strong>Catatan Pembayaran</strong><span>Riwayat transaksi terpusat</span></div>
            </div>
          </div>

          <div className="login-story-note">
            <div className="login-grade-mark" aria-hidden="true"><span>X</span><span>XI</span><span>XII</span></div>
            <div><strong>{data.students.length} siswa</strong><span>Data dari database aplikasi</span></div>
          </div>
        </div>
        <footer className="login-story-footer">
          <span>© 2026 MA Darul Ihya</span>
          <span><CheckCircle2 size={15} />Portal administrasi</span>
        </footer>
      </section>

      <section className="login-access" aria-labelledby="login-heading">
        <div className="login-access-inner">
          <header className="login-access-heading">
            <div className="login-access-label"><LockKeyhole size={15} />Akses akun</div>
            <h2 id="login-heading">Ahlan wa Sahlan</h2>
            <p>Masuk ke portal administrasi keuangan MA Darul Ihya.</p>
          </header>

          <div className="login-form-card">
            <form onSubmit={handleLogin} className="login-form" noValidate>
              <fieldset className="login-role-fieldset">
                <legend>Pilih peran</legend>
                <div className="login-role-options">
                  {roles.map(({ id, label, Icon }) => (
                    <label className={`login-role-option${selectedRole === id ? ' is-selected' : ''}`} key={id}>
                      <input
                        type="radio"
                        name="role"
                        value={id}
                        checked={selectedRole === id}
                        onChange={() => { setSelectedRole(id); setError(''); }}
                      />
                      <Icon size={18} aria-hidden="true" />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="login-field">
                <label htmlFor="login-username">Username</label>
                <div className="login-input-wrap">
                  <UserRound size={19} aria-hidden="true" />
                  <input autoComplete="username" id="login-username" name="username" placeholder="Masukkan username" required />
                </div>
              </div>

              <div className="login-field">
                <label htmlFor="login-password">Kata sandi</label>
                <div className="login-input-wrap">
                  <LockKeyhole size={19} aria-hidden="true" />
                  <input autoComplete="current-password" id="login-password" name="password" placeholder="Masukkan kata sandi" required type={showPassword ? 'text' : 'password'} />
                  <button
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    className="login-password-toggle"
                    onClick={() => setShowPassword((visible) => !visible)}
                    type="button"
                  >
                    {showPassword ? <Eye size={19} /> : <EyeOff size={19} />}
                  </button>
                </div>
              </div>

              <div className="login-forgot-row">
                <button className="login-forgot-link" type="button" onClick={openPasswordReset}>
                  Lupa kata sandi?
                </button>
              </div>

              <Feedback message={error} tone="error" />
              <button className="login-submit-btn" type="submit" disabled={busy}>
                <span>{busy ? 'Menghubungkan…' : 'Masuk ke sistem'}</span><LogIn size={19} aria-hidden="true" />
              </button>
            <p className="login-simulation-note"><ShieldCheck size={16} />Autentikasi menggunakan akun server dan token JWT.</p>
            </form>

            {forgotMode && (
              <section className="login-reset-panel" aria-labelledby="reset-heading">
                <button className="login-reset-back" type="button" onClick={closePasswordReset}>← Kembali ke login</button>
                <div className="login-reset-title">
                  <h3 id="reset-heading">{resetStep === 'request' ? 'Lupa kata sandi?' : resetStep === 'confirm' ? 'Verifikasi OTP WhatsApp' : 'Kata sandi diperbarui'}</h3>
                  <p>{resetStep === 'request'
                    ? 'Masukkan username akun. Kode OTP dikirim ke nomor WhatsApp pemulihan yang tersimpan di akun.'
                    : resetStep === 'confirm' ? 'Masukkan kode 6 digit dari WhatsApp dan buat kata sandi baru.' : 'Kamu sekarang bisa masuk menggunakan kata sandi baru.'}</p>
                </div>
                {resetStep === 'request' && (
                  <form className="login-reset-form" onSubmit={requestPasswordOtp}>
                    <label htmlFor="reset-username">Username akun</label>
                    <input id="reset-username" value={resetUsername} onChange={(event) => setResetUsername(event.target.value)} autoComplete="username" maxLength={80} required placeholder="Masukkan username" />
                    {resetError && <Feedback message={resetError} tone="error" />}
                    {resetMessage && <Feedback message={resetMessage} tone="success" />}
                    <button className="login-submit-btn" type="submit" disabled={resetBusy || !resetUsername.trim()}>{resetBusy ? 'Mengirim...' : 'Kirim kode OTP'}</button>
                  </form>
                )}
                {resetStep === 'confirm' && (
                  <form className="login-reset-form" onSubmit={confirmPasswordReset}>
                    <label htmlFor="reset-otp">Kode OTP 6 digit</label>
                    <input id="reset-otp" inputMode="numeric" autoComplete="one-time-code" value={resetOtp} onChange={(event) => setResetOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} required minLength={6} maxLength={6} placeholder="Masukkan OTP" />
                    <label htmlFor="reset-new-password">Kata sandi baru</label>
                    <div className="login-reset-password-wrap">
                      <input id="reset-new-password" type={showResetPassword ? 'text' : 'password'} autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required minLength={8} maxLength={1024} placeholder="Minimal 8 karakter" />
                      <button
                        aria-label={showResetPassword ? 'Sembunyikan kata sandi baru' : 'Tampilkan kata sandi baru'}
                        aria-pressed={showResetPassword}
                        className="login-password-toggle"
                        onClick={() => setShowResetPassword((visible) => !visible)}
                        type="button"
                      >
                        {showResetPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                      </button>
                    </div>
                    {resetError && <Feedback message={resetError} tone="error" />}
                    {resetMessage && <Feedback message={resetMessage} tone="success" />}
                    <button className="login-submit-btn" type="submit" disabled={resetBusy || resetOtp.length !== 6 || newPassword.length < 8}>{resetBusy ? 'Memverifikasi...' : 'Ubah kata sandi'}</button>
                    <button className="login-forgot-link" type="button" onClick={() => { setResetStep('request'); setResetOtp(''); setResetError(''); setResetMessage(''); }}>Kirim ulang OTP</button>
                  </form>
                )}
                {resetStep === 'done' && (
                  <div className="login-reset-form">
                    {resetMessage && <Feedback message={resetMessage} tone="success" />}
                    <button className="login-submit-btn" type="button" onClick={closePasswordReset}>Kembali ke login</button>
                  </div>
                )}
              </section>
            )}

            <aside className="login-demo-credentials" aria-label="Kredensial akun">
              <div className="login-demo-heading"><BookOpenCheck size={18} /><strong>Akun aplikasi</strong></div>
              <p>Gunakan username dan kata sandi yang sudah terdaftar di database server.</p>
            </aside>
          </div>

          <footer className="login-access-footer">
            <span><Landmark size={15} />MA Darul Ihya</span>
            <span><ShieldCheck size={15} />Aplikasi administrasi</span>
          </footer>
        </div>
      </section>
    </main>
  );
}
