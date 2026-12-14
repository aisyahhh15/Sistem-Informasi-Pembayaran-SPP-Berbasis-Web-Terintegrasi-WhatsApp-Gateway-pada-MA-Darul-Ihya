import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';

const ToastContext = createContext(null);
const icons = { success: CheckCircle2, error: AlertCircle, warning: TriangleAlert, info: Info };

function ToastItem({ toast, onDismiss }) {
  const Icon = icons[toast.tone] || icons.info;
  useEffect(() => {
    const timeout = window.setTimeout(() => onDismiss(toast.id), toast.duration);
    return () => window.clearTimeout(timeout);
  }, [toast.duration, toast.id, onDismiss]);

  return <div className={`app-toast ${toast.tone}`} role={toast.tone === 'error' ? 'alert' : 'status'}>
    <Icon className="app-toast-icon" size={19} aria-hidden="true" />
    <span className="app-toast-message">{toast.message}</span>
    <button className="app-toast-dismiss" type="button" onClick={() => onDismiss(toast.id)} aria-label="Tutup notifikasi"><X size={16} /></button>
  </div>;
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast harus digunakan di dalam ToastProvider.');
  return context;
}

export function useToastFeedback(initialTone = 'success') {
  const { notify } = useToast();
  const [feedback, setFeedbackValue] = useState('');
  const [feedbackTone, setFeedbackToneValue] = useState(initialTone);
  const toneRef = useRef(initialTone);
  const setFeedback = useCallback((message) => {
    setFeedbackValue(message);
    if (message) notify(message, toneRef.current);
  }, [notify]);
  const setFeedbackTone = useCallback((tone) => {
    toneRef.current = tone;
    setFeedbackToneValue(tone);
  }, []);
  return { feedback, setFeedback, feedbackTone, setFeedbackTone };
}

export default function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(0);
  const dismiss = useCallback((id) => setToasts((current) => current.filter((toast) => toast.id !== id)), []);
  const notify = useCallback((message, tone = 'info', duration) => {
    if (!message) return null;
    const id = ++nextId.current;
    setToasts((current) => [...current, {
      id,
      message,
      tone: icons[tone] ? tone : 'info',
      duration: duration || (tone === 'error' ? 6000 : 4500),
    }].slice(-4));
    return id;
  }, []);

  return <ToastContext.Provider value={{ notify, dismiss }}>
    {children}
    <div className="toast-viewport" aria-label="Notifikasi aplikasi">
      {toasts.map((toast) => <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />)}
    </div>
  </ToastContext.Provider>;
}
