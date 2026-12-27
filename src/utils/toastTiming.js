export const TOAST_DURATION_MS = 1500;
export const TOAST_EXIT_MS = 180;

export function scheduleToastLifecycle(onLeaving, onRemove, {
  setTimer = setTimeout,
  clearTimer = clearTimeout,
} = {}) {
  let leaveTimer;
  let removeTimer;
  leaveTimer = setTimer(() => {
    onLeaving();
    removeTimer = setTimer(onRemove, TOAST_EXIT_MS);
  }, TOAST_DURATION_MS - TOAST_EXIT_MS);
  return () => {
    clearTimer(leaveTimer);
    if (removeTimer !== undefined) clearTimer(removeTimer);
  };
}

export function scheduleToastRemoval(onRemove, {
  setTimer = setTimeout,
  clearTimer = clearTimeout,
} = {}) {
  const timer = setTimer(onRemove, TOAST_EXIT_MS);
  return () => clearTimer(timer);
}
