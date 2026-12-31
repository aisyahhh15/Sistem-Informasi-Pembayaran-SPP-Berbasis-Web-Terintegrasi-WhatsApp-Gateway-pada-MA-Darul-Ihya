import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { PAYMENT_METHODS } from '../data';
import { api, apiRequest, listAll } from '../services/api';
import { clearPaymentIdempotencyKey } from '../utils/paymentIdempotency';

const DataContext = createContext(null);
const emptyData = () => ({ students: [], classes: [], sppTariffs: [], invoices: [], transactions: [], waTemplates: [], waMessages: [], teachers: [] });
const emptyProfile = { name: 'Bendahara MA', email: '', defaultPaymentMethod: 'Tunai', acceptedPaymentMethods: ['Tunai', 'Transfer Bank'] };

async function loadData() {
  const [students, classes, sppTariffs, invoices, transactions] = await Promise.all([
    listAll('/students'), listAll('/classes'), listAll('/tariffs'), listAll('/invoices'),
    listAll('/transactions'),
  ]);

  // WhatsApp endpoints are intentionally admin-only. A 403 for Tata Usaha
  // must not block loading the core student, invoice, and payment data.
  const [waTemplates, waMessages] = await Promise.all([
    listAll('/wa-templates').catch(() => []),
    listAll('/wa-messages').catch(() => []),
  ]);
  const classById = new Map(classes.map((item) => [item.id, item]));
  return {
    students: students.map((item) => ({ ...item, paymentScheme: item.paymentScheme || 'Reguler' })),
    classes,
    sppTariffs: sppTariffs.map((item) => ({ ...item, scheme: item.scheme || 'Reguler' })),
    invoices: invoices.map((item) => ({ ...item, paidAmount: Number(item.paidAmount || 0) })),
    transactions: transactions.map((item) => ({ ...item, method: item.method || 'Tunai' })),
    waTemplates,
    waMessages,
    teachers: [...new Set(classes.map((item) => item.homeroomTeacher).filter(Boolean))].map((name) => ({ name })),
    classById,
  };
}

export function DataProvider({ children }) {
  const [data, setData] = useState(emptyData);
  const [accounts, setAccounts] = useState([]);
  const [adminProfile, setAdminProfile] = useState(emptyProfile);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = async () => {
    setLoading(true);
    try { setData(await loadData()); setError(''); }
    catch (cause) { setError(cause.message); }
    finally { setLoading(false); }
  };
  const refreshAdminData = async () => {
    const userData = await listAll('/users');
    setAccounts(userData.map((account) => ({ ...account, id: Number(account.id), name: account.displayName || account.display_name || account.name || account.username || 'Pengguna', displayName: account.displayName || account.display_name || account.name || account.username || 'Pengguna', role: account.role })));
  };
  const refreshWhatsAppMessages = useCallback(async () => {
    const waMessages = await listAll('/wa-messages');
    setData((current) => ({ ...current, waMessages }));
  }, []);
  useEffect(() => { refresh(); }, []);

  const actions = useMemo(() => ({
    async saveStudent(student) {
      const body = { nis: student.nis, name: student.name, classId: student.classId, parentWhatsapp: student.parentWhatsapp, status: student.status, paymentScheme: student.paymentScheme || 'Reguler' };
      if (student.id) await api.update(`/students/${encodeURIComponent(student.id)}`, body);
      else await api.create('/students', body);
      await refresh();
    },
    async deleteStudent(id) { await api.remove(`/students/${encodeURIComponent(id)}`); await refresh(); },
    async saveClass(klass) {
      const body = { name: klass.name, homeroomTeacher: klass.homeroomTeacher || '' };
      if (klass.id) await api.update(`/classes/${encodeURIComponent(klass.id)}`, body);
      else await api.create('/classes', body);
      await refresh();
    },
    async deleteClass(id) { await api.remove(`/classes/${encodeURIComponent(id)}`); await refresh(); },
    async saveTariff(tariff) {
      const body = { schoolYear: tariff.schoolYear, amount: Number(tariff.amount), status: tariff.status || 'Aktif', scheme: tariff.scheme || 'Reguler' };
      if (tariff.id) await api.update(`/tariffs/${encodeURIComponent(tariff.id)}`, body);
      else await api.create('/tariffs', body);
      await refresh();
    },
    async deleteTariff(id) { await api.remove(`/tariffs/${encodeURIComponent(id)}`); await refresh(); },
    async ensureInvoicesForPeriod({ month, year }) {
      const academicStart = month >= 7 ? year : year - 1;
      try {
        const result = await api.create('/invoices', { month, year, schoolYear: `${academicStart}/${academicStart + 1}` });
        await refresh();
        return {
          created: Number(result?.createdCount || 0),
          skipped: Number(result?.skippedCount || 0),
          missingTariff: Number(result?.missingTariff || 0),
          totalActive: Number(result?.totalActiveStudents || 0),
          schoolYear: `${academicStart}/${academicStart + 1}`,
        };
      } catch (cause) {
        if (/409|duplikat|sudah ada/i.test(cause.message)) {
          return { created: 0, skipped: 0, missingTariff: 0, totalActive: 0, schoolYear: `${academicStart}/${academicStart + 1}` };
        }
        throw cause;
      }
    },
    async addRapelInvoices({ studentId, periods }) {
      const result = await api.create('/invoices/rapel', { studentId, periods });
      await refresh();
      return {
        created: (result?.results || []).filter((item) => item.status === 'created'),
        duplicates: (result?.results || []).filter((item) => item.status === 'alreadyExists'),
        missingTariff: (result?.results || []).filter((item) => item.status === 'missingTariff'),
      };
    },
    async recordPayment({ invoiceId, amount, date, method, idempotency }) {
      if (!Number.isInteger(Number(amount)) || Number(amount) <= 0) return null;
      let result;
      try {
        result = await api.create('/payments', { invoiceId, amount: Number(amount), date, method: PAYMENT_METHODS.includes(method) ? method : 'Tunai' }, { idempotencyKey: idempotency?.idempotencyKey });
        clearPaymentIdempotencyKey(idempotency?.storageKey);
      } catch (cause) {
        if (cause.status >= 400 && cause.status < 500) clearPaymentIdempotencyKey(idempotency?.storageKey);
        throw cause;
      }
      await refresh();
      return result || null;
    },
    async recordRapelPayment({ payments, date, method, idempotency }) {
      let result;
      try {
        result = await api.create('/payments/batch', {
          payments: payments.map((payment) => ({ invoiceId: payment.invoiceId, amount: Number(payment.amount) })),
          date,
          method: PAYMENT_METHODS.includes(method) ? method : 'Tunai',
        }, { idempotencyKey: idempotency?.idempotencyKey });
        clearPaymentIdempotencyKey(idempotency?.storageKey);
      } catch (cause) {
        if (cause.status >= 400 && cause.status < 500) clearPaymentIdempotencyKey(idempotency?.storageKey);
        throw cause;
      }
      await refresh();
      return result?.items || [];
    },
    async saveTemplate(template) {
      const body = { name: template.name, body: template.body, status: template.status || 'Aktif' };
      if (template.id) await api.update(`/wa-templates/${encodeURIComponent(template.id)}`, body);
      else await api.create('/wa-templates', body);
      await refresh();
    },
    async sendWhatsApp({ studentId, templateId, invoiceId, transactionId }) {
      if (!invoiceId) throw new Error('Pilih tagihan untuk notifikasi ini.');
      const payload = { studentId, templateId, invoiceId, confirmed: true };
      if (transactionId) payload.transactionId = transactionId;
      const result = await api.create('/wa-messages/send', payload);
      await refresh();
      return result;
    },
    async sendWhatsAppSimulation({ studentId, templateId }) {
      const invoice = data.invoices.find((item) => item.studentId === studentId && item.status !== 'paid');
      if (!invoice) throw new Error('Tidak ada tagihan siswa yang dapat dipakai untuk pesan.');
      await api.create('/wa-messages/simulate', { studentId, templateId, invoiceId: invoice.id });
      await refresh();
    },
  }), [data]);

  const value = useMemo(() => ({ data, accounts, adminProfile, loading, error, refresh, refreshWhatsAppMessages, ...actions,
    refreshAdminData,
    updateAdminCredentials: async ({ username, password }) => {
      const current = accounts.find((account) => account.role === 'admin');
      if (!current) throw new Error('Akun admin tidak ditemukan.');
      await api.update(`/users/${encodeURIComponent(current.id)}`, { username, ...(password ? { password } : {}) });
      await refreshAdminData();
    },
    updateAdminProfile: async (profile) => {
      const saved = await api.update('/settings', profile);
      setAdminProfile(saved);
    },
    createTuAccount: async (account) => {
      await api.create('/users', { username: account.username, password: account.password, displayName: account.name, role: 'tu' });
      await refreshAdminData();
    },
    updateTuAccount: async (accountId, values) => {
      await api.update(`/users/${encodeURIComponent(accountId)}`, { username: values.username, displayName: values.name, ...(values.password ? { password: values.password } : {}) });
      await refreshAdminData();
    },
    deleteTuAccount: async (accountId) => {
      await api.remove(`/users/${encodeURIComponent(accountId)}`);
      await refreshAdminData();
    },
  }), [data, accounts, adminProfile, loading, error, refresh, refreshWhatsAppMessages, actions]);
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const value = useContext(DataContext);
  if (!value) throw new Error('useData harus digunakan di dalam DataProvider.');
  return value;
}
