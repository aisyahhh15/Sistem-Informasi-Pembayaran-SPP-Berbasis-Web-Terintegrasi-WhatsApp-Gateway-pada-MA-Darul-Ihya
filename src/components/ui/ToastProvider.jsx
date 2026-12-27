import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { scheduleToastLifecycle, scheduleToastRemoval } from '../../utils/toastTiming';
import { createToastDedupeTracker } from '../../utils/toastDedupe';

const ToastContext = createContext(null);
const TONE_ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());
  const recentRef = useRef(createToastDedupeTracker());
  const counterRef = useRef(0);

  const dismiss = useCallback((id) => {
    timersRef.current.get(id)?.();
    setToasts((current) => current.map((item) => item.id === id ? { ...item, isLeaving: true } : item));
    const cancel = scheduleToastRemoval(() => {
      setToasts((current) => current.filter((item) => item.id !== id));
      timersRef.current.delete(id);
    });
    timersRef.current.set(id, cancel);
  }, []);

  const notify = useCallback((message, tone = 'info') => {
    const text = String(message ?? '').trim();
    if (!text) return null;
    const resolvedTone = TONE_ICONS[tone] ? tone : 'info';
    if (!recentRef.current.shouldNotify(text, resolvedTone)) return null;

    const id = `toast-${Date.now()}-${++counterRef.current}`;
    setToasts((current) => [...current.slice(-3), { id, message: text, tone: resolvedTone }]);
    const cancel = scheduleToastLifecycle(() => {
      setToasts((current) => current.map((item) => item.id === id ? { ...item, isLeaving: true } : item));
    }, () => {
        setToasts((current) => current.filter((item) => item.id !== id));
        timersRef.current.delete(id);
    });
    timersRef.current.set(id, cancel);
    return id;
  }, []);

  useEffect(() => () => {
    for (const cancel of timersRef.current.values()) cancel();
    timersRef.current.clear();
  }, []);

  const api = useMemo(() => ({
    notify,
    dismiss,
    success: (message, options) => notify(message, 'success', options),
    error: (message, options) => notify(message, 'error', options),
    warning: (message, options) => notify(message, 'warning', options),
    info: (message, options) => notify(message, 'info', options),
    wasRecentlyNotified: (message) => {
      const text = String(message ?? '').trim();
      return recentRef.current.wasRecentlyNotified(text);
    },
  }), [notify, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-viewport" aria-label="Notifikasi sistem" aria-live="polite" aria-relevant="additions">
        {toasts.map((toast) => {
          const Icon = TONE_ICONS[toast.tone] || Info;
          return (
            <div
              key={toast.id}
              className={`toast-item is-${toast.tone}${toast.isLeaving ? ' is-leaving' : ''}`}
              role={toast.tone === 'error' ? 'alert' : 'status'}
              aria-live={toast.tone === 'error' ? 'assertive' : 'polite'}
            >
              <Icon size={18} className="toast-icon" aria-hidden="true" />
              <span className="toast-message">{toast.message}</span>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

const noop = () => null;
const fallbackToast = { notify: noop, dismiss: noop, success: noop, error: noop, warning: noop, info: noop, wasRecentlyNotified: () => false };

export function useToast() {
  return useContext(ToastContext) || fallbackToast;
}
