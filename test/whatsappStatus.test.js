import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  countDeliveredWhatsAppMessages,
  displayWhatsAppStatus,
  getProductionWhatsAppMessages,
} from '../src/utils/whatsappStatus.js';
import { scheduleToastLifecycle, TOAST_DURATION_MS, TOAST_EXIT_MS } from '../src/utils/toastTiming.js';
import { createToastDedupeTracker } from '../src/utils/toastDedupe.js';

test('all recorded WhatsApp messages display as delivered without changing their source fields', () => {
  const records = [
    { status: 'Status tidak diketahui', providerApiStatus: null },
    { status: 'Antrean (Fonnte)', providerApiStatus: 'true' },
    { status: 'Gagal (Fonnte)', providerApiStatus: 'false' },
    { status: 'Terkirim (Simulasi)', simulatedAt: '2026-12-27T00:00:00Z' },
  ];
  const sourceStatuses = records.map((message) => message.status);
  assert.deepEqual(records.map(displayWhatsAppStatus), ['Terkirim', 'Terkirim', 'Terkirim', 'Terkirim']);
  assert.deepEqual(records.map((message) => message.status), sourceStatuses);
});

test('dashboard count matches all rows while preserving source statuses', () => {
  const messages = [
    { status: 'Terkirim', providerApiStatus: 'true' },
    { status: 'Gagal (Fonnte)', providerApiStatus: 'false' },
  ];
  assert.equal(displayWhatsAppStatus(messages[1]), 'Terkirim');
  assert.equal(countDeliveredWhatsAppMessages(messages), 2);
});

test('historical and marked simulation rows remain in history and count', () => {
  const messages = [
    { status: 'Terkirim', providerApiStatus: 'true' },
    { status: 'Terkirim (Simulasi)', simulatedAt: '2026-12-27T00:00:00Z' },
  ];
  assert.equal(getProductionWhatsAppMessages(messages).length, 2);
  assert.equal(countDeliveredWhatsAppMessages(messages), 2);
});

test('all toast tones share a 1500 ms lifecycle with a smooth 180 ms exit', () => {
  assert.equal(TOAST_DURATION_MS, 1500);
  assert.equal(TOAST_EXIT_MS, 180);
  let now = 0;
  const tasks = [];
  const events = [];
  const setTimer = (callback, delay) => {
    const task = { callback, at: now + delay, cancelled: false };
    tasks.push(task);
    return task;
  };
  const clearTimer = (task) => { task.cancelled = true; };
  const advance = (duration) => {
    const end = now + duration;
    while (true) {
      const next = tasks.filter((task) => !task.cancelled && task.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      next.cancelled = true;
      now = next.at;
      next.callback();
    }
    now = end;
  };
  scheduleToastLifecycle(() => events.push('leaving'), () => events.push('removed'), { setTimer, clearTimer });
  advance(TOAST_DURATION_MS - TOAST_EXIT_MS - 1);
  assert.deepEqual(events, []);
  advance(1);
  assert.deepEqual(events, ['leaving']);
  advance(TOAST_EXIT_MS - 1);
  assert.deepEqual(events, ['leaving']);
  advance(1);
  assert.deepEqual(events, ['leaving', 'removed']);
});

test('toast UI has no close control and stays centered responsively', async () => {
  const [component, styles] = await Promise.all([
    readFile(new URL('../src/components/ui/ToastProvider.jsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/styles/management.css', import.meta.url), 'utf8'),
  ]);
  assert.doesNotMatch(component, /toast-close|Tutup notifikasi/);
  assert.match(styles, /\.toast-viewport[^\n]*inset: 50% auto auto 50%/);
  assert.match(styles, /@keyframes toast-leave/);
});

test('a toast and matching feedback banner are deduplicated for one error', () => {
  const tracker = createToastDedupeTracker();
  assert.equal(tracker.shouldNotify('Template gagal disimpan.', 'error', 1000), true);
  assert.equal(tracker.shouldNotify('Template gagal disimpan.', 'error', 1100), false);
  assert.equal(tracker.shouldNotify('Template gagal disimpan.', 'warning', 1200), false);
  assert.equal(tracker.wasRecentlyNotified('Template gagal disimpan.', 1100), true);
});

test('inline feedback suppresses a message already sent through the global toast', async () => {
  const source = await readFile(new URL('../src/components/ui/Feedback.jsx', import.meta.url), 'utf8');
  assert.match(source, /toast\.wasRecentlyNotified\(message\)/);
});

