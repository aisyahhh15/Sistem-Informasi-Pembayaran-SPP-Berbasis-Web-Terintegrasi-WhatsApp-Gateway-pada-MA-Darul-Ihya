export function createToastDedupeTracker({ duplicateWindowMs = 1800, feedbackWindowMs = 10000, maxEntries = 40 } = {}) {
  const recentNotifications = new Map();
  const recentMessages = new Map();

  return {
    shouldNotify(message, tone, now = Date.now()) {
      const text = String(message ?? '').trim();
      const key = text;
      const lastShown = recentNotifications.get(key);
      if (lastShown !== undefined && now - lastShown < duplicateWindowMs) return false;
      recentNotifications.set(key, now);
      recentMessages.set(text, now);
      if (recentNotifications.size > maxEntries) {
        for (const [entry, timestamp] of recentNotifications.entries()) {
          if (now - timestamp > feedbackWindowMs) recentNotifications.delete(entry);
        }
      }
      if (recentMessages.size > maxEntries) {
        for (const [entry, timestamp] of recentMessages.entries()) {
          if (now - timestamp > feedbackWindowMs) recentMessages.delete(entry);
        }
      }
      return true;
    },
    wasRecentlyNotified(message, now = Date.now()) {
      const timestamp = recentMessages.get(String(message ?? '').trim());
      return timestamp !== undefined && now - timestamp < feedbackWindowMs;
    },
  };
}
