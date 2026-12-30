import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BadgeCheck, CheckCircle2, Eye, EyeOff,
  GraduationCap, Landmark, LockKeyhole, LogIn, MessageCircle, ReceiptText,
  ShieldCheck, UserRound, ArrowLeft,
} from 'lucide-react';
import { useData } from '../app/DataProvider';
import Feedback from '../components/ui/Feedback';
import './Login.css';

const roles = [
  { id: 'admin', label: 'Bendahara', Icon: Landmark },
  { id: 'tu', label: 'Tata Usaha', Icon: BadgeCheck },
];

export default function Login({ onLogin }) {
  const navigate = useNavigate();
  const { accounts } = useData();
  const [error, setError] = useState('');
  const [selectedRole, setSelectedRole] = useState('admin');
  const [showPassword, setShowPassword] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [resetUsername, setResetUsername] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetStep, setResetStep] = useState('request');
  const [resetMessage, setResetMessage] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetLoading, setResetLoading] = useState(false);


  const requestPasswordOtp = async (event) => {
    event.preventDefault();
    setResetError('');
    setResetMessage('');
    setResetLoading(true);
    try {
      const apiBaseValue = import.meta.env.VITE_API_BASE_URL || 'https://spp-api-production.up.railway.app/api/v1';
      const apiBase = apiBaseValue.endsWith('/') ? apiBaseValue.slice(0, -1) : apiBaseValue;
      const response = await fetch(`${apiBase}/auth/password-reset/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: resetUsername.trim() }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || payload.success === false) throw new Error(payload.message || 'Permintaan OTP belum berhasil. Coba lagi.');
      setResetStep('confirm');
      setResetMessage(payload.message || 'Jika akun dan nomor pemulihan tersedia, kode OTP akan dikirim melalui WhatsApp.');
    } catch (requestError) {
      setResetError(requestError.message || 'Tidak dapat menghubungi server. Coba beberapa saat lagi.');
    } finally {
      setResetLoading(false);
    }
  };

  const confirmPasswordReset = async (event) => {
    event.preventDefault();
    setResetError('');
    setResetMessage('');
    setResetLoading(true);
    try {
      const apiBaseValue = import.meta.env.VITE_API_BASE_URL || 'https://spp-api-production.up.railway.app/api/v1';
      const apiBase = apiBaseValue.endsWith('/') ? apiBaseValue.slice(0, -1) : apiBaseValue;
      const response = await fetch(`${apiBase}/auth/password-reset/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: resetUsername.trim(), otp, newPassword }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || payload.success === false) throw new Error(payload.message || 'Kode OTP tidak valid atau sudah kedaluwarsa.');
      setResetMessage('Password berhasil diperbarui. Silakan masuk menggunakan password baru.');
      setResetStep('done');
      setOtp('');
      setNewPassword('');
    } catch (requestError) {
      setResetError(requestError.message || 'Tidak dapat menghubungi server. Coba beberapa saat lagi.');
    } finally {
      setResetLoading(false);
    }
  };

  const openPasswordReset = () => {
    setForgotMode(true);
    setResetStep('request');
    setResetUsername('');
    setResetMessage('');
    setResetError('');
  };

  const closePasswordReset = () => {
    setForgotMode(false);
    setResetMessage('');
    setResetError('');
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    setError('');
    const formData = new FormData(event.currentTarget);
    const username = formData.get('username')?.toString().trim() || '';
    const password = formData.get('password')?.toString() || '';
    try {
      const apiBaseValue = import.meta.env.VITE_API_BASE_URL || 'https://spp-api-production.up.railway.app/api/v1';
      const apiBase = apiBaseValue.endsWith('/') ? apiBaseValue.slice(0, -1) : apiBaseValue;
      const response = await fetch(`${apiBase}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || payload.success === false || !payload.data?.accessToken || !payload.data?.user) {
        throw new Error(payload.message || 'Username atau password tidak valid.');
      }
      const user = payload.data.user;
      if (user.role !== selectedRole) {
        throw new Error('Akun ini tidak memiliki peran yang dipilih.');
      }
      onLogin({
        id: user.id,
        username: user.username,
        name: user.displayName,
        role: user.role,
        accessToken: payload.data.accessToken,
      });
      navigate('/');
    } catch (loginError) {
      setError(loginError.message || 'Tidak dapat menghubungi server. Coba lagi.');
    }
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
          <div className="login-period"><span className="login-status-dot" />Portal administrasi MA Darul Ihya</div>

          <div className="login-intro">
            <div className="login-trust-label"><ShieldCheck size={16} />Amanah &amp; Akuntabel</div>
            <h2>Sistem Informasi Pembayaran SPP</h2>
            <p>Kelola administrasi keuangan madrasah dengan pencatatan yang rapi, transparan, dan mudah ditinjau.</p>
          </div>

          <div className="login-feature-grid">
            <div className="login-feature-card">
              <span className="login-feature-icon"><MessageCircle size={20} /></span>
              <div><strong>Notifikasi WhatsApp</strong><span>Pengingat pembayaran siswa</span></div>
            </div>
            <div className="login-feature-card">
              <span className="login-feature-icon"><ReceiptText size={20} /></span>
              <div><strong>Catatan Pembayaran</strong><span>Riwayat transaksi terpusat</span></div>
            </div>
          </div>

          <div className="login-story-note">
            <div className="login-grade-mark" aria-hidden="true"><span>X</span><span>XI</span><span>XII</span></div>
            <div><strong>Administrasi keuangan</strong><span>Pembayaran SPP MA Darul Ihya</span></div>
          </div>
        </div>
        <footer className="login-story-footer">
          <span>© 2026 MA Darul Ihya</span>
          <span><CheckCircle2 size={15} />Portal administrasi MA Darul Ihya</span>
        </footer>
      </section>

      <section className="login-access" aria-labelledby="login-heading">
        <div className="login-access-inner">
          <header className="login-access-heading">
            <div className="login-access-label"><LockKeyhole size={15} />Portal administrasi</div>
            <h2 id="login-heading">Ahlan wa Sahlan</h2>
            <p>Masuk ke portal administrasi keuangan MA Darul Ihya.</p>
          </header>

          <div className="login-form-card">
            {forgotMode ? (
              <div className="login-form">
                <button className="login-back-btn" type="button" onClick={closePasswordReset}>
                  <ArrowLeft size={16} /> Kembali ke halaman masuk
                </button>
                <div className="login-reset-heading">
                  <h3>{resetStep === 'request' ? 'Lupa kata sandi?' : resetStep === 'confirm' ? 'Verifikasi OTP' : 'Password diperbarui'}</h3>
                  <p>{resetStep === 'request'
                    ? 'Masukkan username akun. Jika nomor WhatsApp pemulihan sudah terdaftar, kode OTP akan dikirim ke nomor tersebut.'
                    : resetStep === 'confirm'
                      ? 'Masukkan 6 digit kode dari WhatsApp dan buat kata sandi baru.'
                      : 'Kata sandi akun berhasil diubah.'}</p>
                </div>
                {resetStep === 'request' && (
                  <form className="login-reset-form" onSubmit={requestPasswordOtp}>
                    <div className="login-field">
                      <label htmlFor="reset-username">Username</label>
                      <div className="login-input-wrap">
                        <UserRound size={19} aria-hidden="true" />
                        <input id="reset-username" autoComplete="username" value={resetUsername} onChange={(event) => setResetUsername(event.target.value)} placeholder="Masukkan username akun" required maxLength={80} />
                      </div>
                    </div>
                    <Feedback message={resetError} tone="error" />
                    <Feedback message={resetMessage} tone="success" />
                    <button className="login-submit-btn" type="submit" disabled={resetLoading}>
                      <span>{resetLoading ? 'Memproses...' : 'Kirim kode OTP'}</span><MessageCircle size={18} />
                    </button>
                  </form>
                )}
                {resetStep === 'confirm' && (
                  <form className="login-reset-form" onSubmit={confirmPasswordReset}>
                    <div className="login-field">
                      <label htmlFor="reset-otp">Kode OTP</label>
                      <div className="login-input-wrap">
                        <LockKeyhole size={19} aria-hidden="true" />
                        <input id="reset-otp" inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="6 digit kode OTP" required minLength={6} maxLength={6} />
                      </div>
                    </div>
                    <div className="login-field">
                      <label htmlFor="reset-new-password">Kata sandi baru</label>
                      <div className="login-input-wrap">
                        <LockKeyhole size={19} aria-hidden="true" />
                        <input id="reset-new-password" type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="Minimal 8 karakter" required minLength={8} maxLength={1024} />
                      </div>
                    </div>
                    <Feedback message={resetError} tone="error" />
                    <Feedback message={resetMessage} tone="success" />
                    <button className="login-submit-btn" type="submit" disabled={resetLoading || otp.length !== 6 || newPassword.length < 8}>
                      <span>{resetLoading ? 'Memverifikasi...' : 'Ubah kata sandi'}</span><ShieldCheck size={18} />
                    </button>
                    <button className="login-text-btn" type="button" onClick={() => { setResetStep('request'); setOtp(''); setResetError(''); setResetMessage(''); }}>Kirim ulang kode dengan username yang sama</button>
                  </form>
                )}
                {resetStep === 'done' && (
                  <div className="login-reset-form">
                    <Feedback message={resetMessage} tone="success" />
                    <button className="login-submit-btn" type="button" onClick={closePasswordReset}>Kembali ke login</button>
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleLogin} className="login-form" noValidate>
                <fieldset className="login-role-fieldset">
                  <legend>Pilih peran</legend>
                  <div className="login-role-options">
                    {roles.map(({ id, label, Icon }) => (
                      <label className={`login-role-option${selectedRole === id ? ' is-selected' : ''}`} key={id}>
                        <input type="radio" name="role" value={id} checked={selectedRole === id} onChange={() => { setSelectedRole(id); setError(''); }} />
                        <Icon size={18} aria-hidden="true" /><span>{label}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <div className="login-field">
                  <label htmlFor="login-username">Username</label>
                  <div className="login-input-wrap"><UserRound size={19} aria-hidden="true" /><input autoComplete="username" id="login-username" name="username" placeholder="Masukkan username" required /></div>
                </div>
                <div className="login-field">
                  <label htmlFor="login-password">Kata sandi</label>
                  <div className="login-input-wrap">
                    <LockKeyhole size={19} aria-hidden="true" />
                    <input autoComplete="current-password" id="login-password" name="password" placeholder="Masukkan kata sandi" required type={showPassword ? 'text' : 'password'} />
                    <button aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} className="login-password-toggle" onClick={() => setShowPassword((visible) => !visible)} type="button">
                      {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                    </button>
                  </div>
                </div>
                <div className="login-forgot-row"><button className="login-text-btn" type="button" onClick={openPasswordReset}>Lupa kata sandi?</button></div>
                <Feedback message={error} tone="error" />
                <button className="login-submit-btn" type="submit"><span>Masuk ke sistem</span><LogIn size={19} aria-hidden="true" /></button>
              </form>
            )}
          </div>

          <footer className="login-access-footer">
            <span><Landmark size={15} />MA Darul Ihya</span>
            <span><ShieldCheck size={15} />Prototipe frontend</span>
          </footer>
        </div>
      </section>
    </main>
  );
}
