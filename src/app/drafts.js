/* drafts.js · DSA.drafts: code drafts and harness output in IndexedDB (database
 * "dsa-mastery", object store "drafts", records { id, value, updatedAt }). Promise API.
 * When IndexedDB is unavailable (some file:// setups, private modes) or does not answer,
 * the drafts live in memory for this tab and DSA.drafts.persistent is false. */
(function () {
  "use strict";
  const DSA = window.DSA;
  const DB_NAME = "dsa-mastery", STORE = "drafts", VERSION = 1;
  let dbPromise = null, memory = null, persistent = false;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(resolve => {
      let settled = false;
      const done = db => {
        if (settled) { if (db) db.close(); return; }
        settled = true;
        persistent = !!db;
        if (!db) memory = memory || new Map();
        resolve(db);
      };
      let req;
      try {
        if (!window.indexedDB) return done(null);
        req = window.indexedDB.open(DB_NAME, VERSION);
      } catch (e) { return done(null); }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => db.close();
        done(db);
      };
      req.onerror = () => done(null);
      setTimeout(() => done(null), 4000);       // some file:// setups never answer
    });
    return dbPromise;
  }

  /** Runs fn(store) in one transaction; resolves with the last request's result. */
  function run(db, mode, fn) {
    return new Promise((resolve, reject) => {
      let t;
      try { t = db.transaction(STORE, mode); } catch (e) { reject(e); return; }
      let result;
      const req = fn(t.objectStore(STORE));
      if (req) req.onsuccess = () => { result = req.result; };
      t.oncomplete = () => resolve(result);
      t.onerror = () => reject(t.error || new Error("IndexedDB request failed"));
      t.onabort = () => reject(t.error || new Error("IndexedDB transaction aborted"));
    });
  }
  const copy = v => (v == null || typeof v !== "object" ? v : DSA.util.clone(v));

  DSA.drafts = {
    /** Opens the database (called by boot.js; every method also opens it on demand). */
    ready: () => open().then(() => persistent),
    /** false while drafts are kept only in memory. */
    get persistent() { return persistent; },
    async get(id) {
      const db = await open();
      if (!db) { const r = memory.get(String(id)); return r ? copy(r.value) : undefined; }
      const rec = await run(db, "readonly", s => s.get(String(id)));
      return rec ? rec.value : undefined;
    },
    async put(id, value) {
      const rec = { id: String(id), value: copy(value), updatedAt: Date.now() };
      const db = await open();
      if (!db) { memory.set(rec.id, rec); return; }
      await run(db, "readwrite", s => s.put(rec));
    },
    async delete(id) {
      const db = await open();
      if (!db) { memory.delete(String(id)); return; }
      await run(db, "readwrite", s => s.delete(String(id)));
    },
    /** Every draft as [{ id, value, updatedAt }]. */
    async entries() {
      const db = await open();
      if (!db) return Array.from(memory.values()).map(r => Object.assign({}, r, { value: copy(r.value) }));
      return (await run(db, "readonly", s => s.getAll())) || [];
    },
    /** Every draft as { id: value } (the shape used in backups). */
    async all() {
      const out = {};
      for (const r of await DSA.drafts.entries()) out[r.id] = r.value;
      return out;
    },
    async clear() {
      const db = await open();
      if (!db) { memory.clear(); return; }
      await run(db, "readwrite", s => s.clear());
    },
    /** Replaces every draft with { id: value } in one transaction. */
    async replaceAll(map) {
      const db = await open();
      const now = Date.now();
      const recs = Object.entries(map || {}).map(([id, value]) => ({ id: String(id), value: copy(value), updatedAt: now }));
      if (!db) { memory.clear(); for (const r of recs) memory.set(r.id, r); return; }
      await run(db, "readwrite", s => { s.clear(); let last = null; for (const r of recs) last = s.put(r); return last; });
    }
  };
})();
