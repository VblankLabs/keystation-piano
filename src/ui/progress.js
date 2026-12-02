// Progreso guardado por canción (localStorage) + biblioteca de archivos
// importados recientes (IndexedDB) para no volver a arrastrar los mismos .mid/.mxl.

const PROGRESS_KEY = 'keystation-piano/progress';
const DB_NAME = 'keystation-piano-db';
const STORE = 'recent-songs';
const MAX_RECENT = 15;

export function songKey(song) {
  return song?.id || `${song?.title || 'song'}::${song?.author || ''}`.toLowerCase();
}

export function loadProgressMap() {
  try {
    const raw = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}');
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  } catch {
    return {};
  }
}

export function getSongProgress(id) {
  return loadProgressMap()[id] ?? null;
}

/** Guarda el mejor resultado de una canción. Devuelve true si es nuevo récord. */
export function recordSongResult(song, res, { speed = 100, hands = 'both' } = {}) {
  if (!song || res.mode === 'listen') return false;
  const key = songKey(song);
  const map = loadProgressMap();
  const prev = map[key];
  const acc = Math.round(res.accuracy * 100);
  const score = Math.round(res.score);
  const isNewBest =
    !prev ||
    res.stars > prev.stars ||
    (res.stars === prev.stars && acc > prev.accuracy) ||
    (res.stars === prev.stars && acc === prev.accuracy && score > prev.score);

  map[key] = {
    stars: Math.max(prev?.stars ?? 0, res.stars),
    accuracy: Math.max(prev?.accuracy ?? 0, acc),
    score: Math.max(prev?.score ?? 0, score),
    maxSpeed: Math.max(prev?.maxSpeed ?? 0, speed),
    plays: (prev?.plays ?? 0) + 1,
    lastHands: hands,
    updatedAt: Date.now(),
  };
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(map));
  } catch {
    /* modo privado */
  }
  return isNewBest;
}

// ── IndexedDB para canciones importadas recientes ───────────
function openDB() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveRecentSong({ id, title, author, fileName, kind, buffer }) {
  const db = await openDB();
  if (!db) return;
  try {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    store.put({ id, title, author, fileName, kind, buffer, savedAt: Date.now() });
    await new Promise((r) => {
      tx.oncomplete = r;
      tx.onerror = r;
    });
    // mantener como máximo MAX_RECENT
    const all = await listRecentSongs();
    if (all.length > MAX_RECENT) {
      const tx2 = db.transaction(STORE, 'readwrite');
      const s2 = tx2.objectStore(STORE);
      for (const old of all.slice(MAX_RECENT)) s2.delete(old.id);
    }
  } catch {
    /* ignorar errores de cuota */
  }
}

export async function listRecentSongs() {
  const db = await openDB();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => {
        const items = (req.result || []).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
        resolve(items);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function deleteRecentSong(id) {
  const db = await openDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = resolve;
      tx.onerror = resolve;
    } catch {
      resolve();
    }
  });
}
