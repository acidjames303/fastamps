/**
 * Offline install *draft* queue.
 * Drafts are stored on-device and submitted through the normal
 * submit-install-claim-v2 API when online. Nothing is approved offline
 * and nothing bypasses the server for financial state.
 */
const DB_NAME = 'fastamps-connect-offline';
const STORE = 'install_drafts';
const DB_VERSION = 1;

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  });
}

async function withStore(mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const store = tx.objectStore(STORE);
    let result;
    try {
      result = fn(store);
    } catch (error) {
      reject(error);
      return;
    }
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
  });
}

export function isOnline() {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}

export async function listInstallDrafts() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => {
      const rows = (req.result || []).sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
      resolve(rows);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function saveInstallDraft(draft) {
  const id = draft.id || `draft_${crypto.randomUUID()}`;
  const row = {
    ...draft,
    id,
    updated_at: new Date().toISOString(),
    status: draft.status || 'queued',
  };
  await withStore('readwrite', (store) => store.put(row));
  return row;
}

export async function deleteInstallDraft(id) {
  await withStore('readwrite', (store) => store.delete(id));
}

/**
 * Persist a claim draft when offline or when upload/submit fails due to network.
 * Photos are stored as object URLs / File blobs only while the tab session lasts;
 * metadata always persists so the installer can retry.
 */
export async function queueInstallDraftFromForm({
  charger,
  form,
  photoLocations,
  reason = 'offline',
  error_message = '',
}) {
  return saveInstallDraft({
    kind: 'install_claim',
    status: 'queued',
    reason,
    error_message,
    claim_token: charger?.claim_token || '',
    serial_number: charger?.serial_number || '',
    pin_code: charger?.pin_code || '',
    install_date: form?.install_date || '',
    site_postcode: form?.site_postcode || '',
    wholesaler: form?.wholesaler || '',
    wholesaler_branch: form?.wholesaler_branch || '',
    consent_confirmed: Boolean(form?.consent_confirmed),
    photo_locations: photoLocations || null,
    created_at: new Date().toISOString(),
  });
}

function isNetworkError(error) {
  const message = String(error?.message || error || '').toLowerCase();
  return (
    !isOnline()
    || message.includes('network')
    || message.includes('failed to fetch')
    || message.includes('offline')
    || error?.code === 'NETWORK_ERROR'
  );
}

/**
 * Attempt to submit queued drafts using the live API. Requires photo URLs already
 * uploaded (or present on the draft). Drafts without photo URLs stay queued for
 * the installer to reopen and attach photos while online.
 */
export async function syncInstallDrafts({ invokeSubmit, uploadFiles }) {
  if (!isOnline()) {
    return { synced: 0, remaining: (await listInstallDrafts()).length, offline: true };
  }
  const drafts = await listInstallDrafts();
  let synced = 0;
  const failures = [];

  for (const draft of drafts) {
    if (draft.status === 'syncing') continue;
    try {
      await saveInstallDraft({ ...draft, status: 'syncing' });
      let serialUrl = draft.serial_photo_url;
      let installUrl = draft.install_photo_url;
      if ((!serialUrl || !installUrl) && typeof uploadFiles === 'function' && draft.serial_photo_file && draft.install_photo_file) {
        const uploaded = await uploadFiles(draft);
        serialUrl = uploaded.serial_photo_url;
        installUrl = uploaded.install_photo_url;
      }
      if (!serialUrl || !installUrl) {
        await saveInstallDraft({
          ...draft,
          status: 'needs_photos',
          error_message: 'Open this draft online and re-attach both photos, then submit.',
        });
        failures.push({ id: draft.id, error: 'photos_required' });
        continue;
      }
      await invokeSubmit({
        claim_token: draft.claim_token,
        serial_number: draft.serial_number,
        pin_code: draft.pin_code,
        serial_photo_url: serialUrl,
        install_photo_url: installUrl,
        ...(draft.photo_locations?.serial || {}),
        ...(draft.photo_locations?.installed || {}),
        install_date: draft.install_date,
        site_postcode: draft.site_postcode,
        wholesaler: draft.wholesaler,
        wholesaler_branch: draft.wholesaler_branch,
        consent_confirmed: draft.consent_confirmed,
      });
      await deleteInstallDraft(draft.id);
      synced += 1;
    } catch (error) {
      const network = isNetworkError(error);
      await saveInstallDraft({
        ...draft,
        status: network ? 'queued' : 'failed',
        error_message: error?.response?.data?.error || error?.message || 'Sync failed',
      });
      failures.push({ id: draft.id, error: error?.message || 'sync_failed', network });
      if (network) break;
    }
  }

  return {
    synced,
    remaining: (await listInstallDrafts()).length,
    failures,
    offline: false,
  };
}

export { isNetworkError };
