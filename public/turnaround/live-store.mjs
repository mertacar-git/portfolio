import { emptyShift, updateShift } from './live-model.mjs';

export function openShift(shiftId, flights, onChange) {
  const channel = new BroadcastChannel('turnaround-shift-' + shiftId);
  const connection = new Promise((resolve, reject) => {
    const request = indexedDB.open('turnaround-live', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('shifts');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  async function transact(action) {
    const database = await connection;
    return new Promise((resolve, reject) => {
      const transaction = database.transaction('shifts', action ? 'readwrite' : 'readonly');
      const store = transaction.objectStore('shifts');
      const request = store.get(shiftId);
      let result;
      request.onsuccess = () => {
        const state = request.result ?? emptyShift();
        result = action ? updateShift(state, action, flights) : { ok: true, state };
        if (action && result.ok) store.put(result.state, shiftId);
      };
      transaction.oncomplete = () => {
        if (action && result.ok) channel.postMessage(result.state.revision);
        resolve(result);
      };
      transaction.onabort = () => reject(transaction.error ?? Error('The shift transaction was aborted.'));
    });
  }
  const refresh = () => transact().then(({ state }) => onChange(state)).catch(error => onChange(null, error));
  channel.addEventListener('message', refresh);
  window.addEventListener('focus', refresh);
  return { submit: transact, refresh };
}
