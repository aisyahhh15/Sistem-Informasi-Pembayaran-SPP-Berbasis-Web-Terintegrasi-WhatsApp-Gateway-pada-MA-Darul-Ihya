import React, { useRef } from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { useToast } from './ToastProvider';

const icons = { success: CheckCircle2, error: AlertCircle, warning: Info };

export default function Feedback({ message, tone = 'success' }) {
  const toast = useToast();
  const suppressedMessages = useRef(new Set());
  if (!message) return null;
  const key = `${tone}:${message}`;
  if (toast.wasRecentlyNotified(message)) suppressedMessages.current.add(key);
  if (suppressedMessages.current.has(key)) return null;
  const Icon = icons[tone] || icons.success;
  return <div className={`inline-feedback ${tone}`} role={tone === 'error' ? 'alert' : 'status'} aria-live={tone === 'error' ? 'assertive' : 'polite'}>
    <Icon size={17} aria-hidden="true" />
    <span>{message}</span>
  </div>;
}
