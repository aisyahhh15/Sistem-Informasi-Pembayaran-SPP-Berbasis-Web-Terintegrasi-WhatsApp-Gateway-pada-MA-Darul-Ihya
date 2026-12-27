import React, { useEffect, useId, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';

export default function ConfirmDialog({
  title,
  message,
  details = [],
  confirmText = 'Ya, lanjutkan',
  cancelText = 'Batal',
  busy = false,
  onConfirm,
  onCancel,
  variant = 'danger',
}) {
  const titleId = useId();
  const messageId = useId();
  const cancelRef = useRef(null);

  useEffect(() => {
    cancelRef.current?.focus();
    const closeOnEscape = (event) => {
      if (event.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onCancel, busy]);

  return <div className="dialog-backdrop confirm-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !busy && onCancel()}>
    <section className="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={messageId}>
      <div className={`confirm-dialog-icon ${variant}`} aria-hidden="true"><AlertTriangle size={22} /></div>
      <div className="confirm-dialog-copy">
        <h2 id={titleId}>{title}</h2>
        <p id={messageId}>{message}</p>
      </div>
      {details.length > 0 && (
        <dl className="confirm-dialog-details">
          {details.map((item) => (
            <div key={item.label}>
              <dt>{item.label}</dt>
              <dd>{item.value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="confirm-dialog-actions">
        <button ref={cancelRef} className="button button-secondary" type="button" disabled={busy} onClick={onCancel}>{cancelText}</button>
        <button className={`button ${variant === 'danger' ? 'button-danger' : 'button-primary'}`} type="button" disabled={busy} onClick={onConfirm}>{busy ? 'Memproses…' : confirmText}</button>
      </div>
    </section>
  </div>;
}
