/**
 * The real iPhone sounds, imported by the magician from their own files. They stay
 * on the phone (IndexedDB): Apple's sounds are never part of the app's files.
 */
const DB_NAME = 'void_sounds';
const STORE = 'files';
export const SOUND_KEYS = ['airdrop', 'ring'];

const files = {}; // key -> { name, data: ArrayBuffer }
const decoded = {}; // key -> AudioBuffer

function transaction(mode, work) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction(STORE, mode);
      const request = work(tx.objectStore(STORE));
      tx.oncomplete = () => {
        open.result.close();
        resolve(request.result);
      };
      tx.onerror = () => reject(tx.error);
    };
  });
}

// decodeAudioData empties the buffer it is given: always hand it a copy
const decode = (ctx, data) => new Promise((resolve, reject) => ctx.decodeAudioData(data.slice(0), resolve, reject));

export async function loadSounds() {
  if (!window.indexedDB) return;
  for (const key of SOUND_KEYS) {
    try {
      const entry = await transaction('readonly', (store) => store.get(key));
      if (entry) files[key] = entry;
    } catch {
      // private browsing: the app keeps its own imitation
    }
  }
}

export const soundName = (key) => files[key]?.name || '';

export function decodeSounds(ctx) {
  SOUND_KEYS.forEach((key) => {
    if (!files[key] || decoded[key]) return;
    decode(ctx, files[key].data)
      .then((buffer) => {
        decoded[key] = buffer;
      })
      .catch(() => {});
  });
}

/** Rejects when the file is not a sound this phone can play: nothing is replaced then. */
export async function importSound(ctx, key, file) {
  const data = await file.arrayBuffer();
  const buffer = await decode(ctx, data);
  const entry = { name: file.name, data };
  await transaction('readwrite', (store) => store.put(entry, key));
  files[key] = entry;
  decoded[key] = buffer;
}

export async function removeSound(key) {
  delete files[key];
  delete decoded[key];
  await transaction('readwrite', (store) => store.delete(key));
}

/** Plays an imported sound, or returns null when there is none ready. */
export function playImported(ctx, key, { loop = false } = {}) {
  if (!decoded[key]) return null;
  const source = ctx.createBufferSource();
  source.buffer = decoded[key];
  source.loop = loop;
  source.connect(ctx.destination);
  source.start();
  return source;
}
