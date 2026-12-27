import React, { useEffect, useId, useState } from 'react';
import { X } from 'lucide-react';
import Feedback from './Feedback';
import { formatRupiah } from '../../utils/formatters';

function getStartYear(value, fallback = new Date().getFullYear()) {
  const match = String(value ?? '').match(/^(\d{4})\/\d{4}$/);
  if (match) return Number(match[1]);
  if (/^\d{4}$/.test(String(value ?? ''))) return Number(value);
  return fallback;
}

export default function EntityDialog({ title, fields, initialValue = {}, error = '', fieldErrors = null, onSave, onClose }) {
  const titleId = useId();
  const [values, setValues] = useState(() => Object.fromEntries(
    fields.map((field) => {
      const raw = initialValue[field.name] ?? field.defaultValue ?? '';
      if (field.type === 'academicYear') {
        const startYear = getStartYear(raw, field.defaultStartYear ?? new Date().getFullYear());
        return [field.name, `${startYear}/${startYear + 1}`];
      }
      return [field.name, raw];
    }),
  ));
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const closeOnEscape = (event) => event.key === 'Escape' && !submitting && onClose();
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose, submitting]);

  const update = (name, value) => setValues((current) => ({ ...current, [name]: value }));
  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await onSave(values);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !submitting && onClose()}>
      <section className="entity-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="entity-dialog-header">
          <h3 id={titleId}>{title}</h3>
          <button className="icon-button" type="button" onClick={onClose} disabled={submitting} aria-label="Tutup dialog"><X size={20} /></button>
        </header>
        <form className="entity-form" onSubmit={handleSubmit}>
          {error && <div className="dialog-inline-error"><Feedback message={error} tone="error" /></div>}
          {fields.map((field) => {
            const fieldError = fieldErrors?.[field.name];
            const selectedStartYear = field.type === 'academicYear'
              ? getStartYear(values[field.name], field.defaultStartYear ?? new Date().getFullYear())
              : null;
            const yearOptions = field.type === 'academicYear'
              ? [...new Set([...(field.startYears || []), selectedStartYear])].sort((a, b) => a - b)
              : [];

            return (
              <div className="field" key={field.name}>
                <label htmlFor={`${titleId}-${field.name}`}>{field.label}</label>
                {field.type === 'static' ? (
                  <div id={`${titleId}-${field.name}`} className="field-static-value" role="note">
                    <span className="status-badge">{values[field.name] || field.defaultValue || '-'}</span>
                    {field.note && <small>{field.note}</small>}
                  </div>
                ) : field.type === 'academicYear' ? (
                  <div className="field-academic-year">
                    <select
                      id={`${titleId}-${field.name}`}
                      value={selectedStartYear}
                      onChange={(event) => {
                        const start = Number(event.target.value);
                        update(field.name, `${start}/${start + 1}`);
                      }}
                      aria-invalid={Boolean(fieldError)}
                      required={field.required !== false}
                    >
                      {yearOptions.map((year) => (
                        <option key={year} value={year}>{year} ({year}/{year + 1})</option>
                      ))}
                    </select>
                    <span className="field-academic-preview" aria-live="polite">
                      T.A. <strong>{selectedStartYear}/{selectedStartYear + 1}</strong>
                    </span>
                  </div>
                ) : field.type === 'select' ? (
                  <select
                    id={`${titleId}-${field.name}`}
                    value={values[field.name]}
                    onChange={(event) => update(field.name, event.target.value)}
                    aria-invalid={Boolean(fieldError)}
                    required={field.required !== false}
                  >
                    {field.options.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
                  </select>
                ) : field.type === 'textarea' ? (
                  <textarea
                    id={`${titleId}-${field.name}`}
                    rows={field.rows || 5}
                    value={values[field.name]}
                    onChange={(event) => update(field.name, event.target.value)}
                    placeholder={field.placeholder}
                    aria-invalid={Boolean(fieldError)}
                    required={field.required !== false}
                  />
                ) : field.type === 'checkbox' ? (
                  <input
                    id={`${titleId}-${field.name}`}
                    type="checkbox"
                    checked={Boolean(values[field.name])}
                    onChange={(event) => update(field.name, event.target.checked)}
                    aria-invalid={Boolean(fieldError)}
                    required={field.required === true}
                  />
                ) : (
                  <input
                    id={`${titleId}-${field.name}`}
                    type={field.type || 'text'}
                    inputMode={field.inputMode}
                    autoComplete={field.autoComplete}
                    maxLength={field.maxLength}
                    value={values[field.name]}
                    onChange={(event) => update(field.name, event.target.value)}
                    placeholder={field.placeholder}
                    min={field.min}
                    max={field.max}
                    step={field.step}
                    aria-invalid={Boolean(fieldError)}
                    required={field.required !== false}
                  />
                )}
                {field.formatRupiahPreview && values[field.name] !== '' && Number.isSafeInteger(Number(values[field.name])) && Number(values[field.name]) > 0 && (
                  <span className="field-help field-rupiah-preview">Nominal: <strong>{formatRupiah(Number(values[field.name]))}</strong></span>
                )}
                {fieldError && <span className="field-error" role="alert">{fieldError}</span>}
                {field.help && <span className="field-help">{field.help}</span>}
              </div>
            );
          })}
          <div className="dialog-actions">
            <button className="button button-secondary" type="button" onClick={onClose} disabled={submitting}>Batal</button>
            <button className="button button-primary" type="submit" disabled={submitting}>{submitting ? 'Menyimpan…' : 'Simpan'}</button>
          </div>
        </form>
      </section>
    </div>
  );
}
