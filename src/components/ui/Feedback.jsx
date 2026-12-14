import React, { useEffect, useRef } from 'react';
import { useToast } from './ToastProvider';

export default function Feedback({ message, tone = 'success' }) {
  const { notify } = useToast();
  const lastNotice = useRef('');

  useEffect(() => {
    if (!message) {
      lastNotice.current = '';
      return;
    }
    const signature = `${tone}:${message}`;
    if (lastNotice.current === signature) return;
    lastNotice.current = signature;
    notify(message, tone);
  }, [message, notify, tone]);

  return null;
}
