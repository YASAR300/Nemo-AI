const listeners = new Set();

export function emitWebToast(payload) {
  listeners.forEach((fn) => fn(payload));
}

export function subscribeWebToast(handler) {
  listeners.add(handler);
  return () => listeners.delete(handler);
}
