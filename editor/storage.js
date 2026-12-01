/* ============================================================
   editor/storage.js — хранение черновика в IndexedDB + миграция
   ============================================================ */

(function () {
  "use strict";

  const E = window.QPLATE_EDITOR;
  const DB_NAME = "qplate-editor-v1";
  const DB_VERSION = 1;
  const OBJECT_STORE = "drafts";
  const DRAFT_KEY = "current";

  let dbPromise = null;
  let useFallback = false;

  function openDb() {
    if (useFallback || typeof window.indexedDB === "undefined") {
      useFallback = true;
      return Promise.resolve(null);
    }
    if (dbPromise) return dbPromise;

    dbPromise = new Promise(function (resolve) {
      try {
        const req = window.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = function () {
          const db = req.result;
          if (!db.objectStoreNames.contains(OBJECT_STORE)) {
            db.createObjectStore(OBJECT_STORE);
          }
        };
        req.onsuccess = function () {
          const db = req.result;
          db.onversionchange = function () {
            db.close();
            dbPromise = null;
          };
          resolve(db);
        };
        req.onerror = function () {
          useFallback = true;
          resolve(null);
        };
        req.onblocked = function () {
          useFallback = true;
          resolve(null);
        };
      } catch (err) {
        useFallback = true;
        resolve(null);
      }
    });

    return dbPromise;
  }

  function idbGet(db) {
    return new Promise(function (resolve, reject) {
      try {
        const tx = db.transaction(OBJECT_STORE, "readonly");
        const store = tx.objectStore(OBJECT_STORE);
        const req = store.get(DRAFT_KEY);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { reject(req.error || new Error("idb read error")); };
      } catch (err) {
        reject(err);
      }
    });
  }

  function idbPut(db, value) {
    return new Promise(function (resolve, reject) {
      try {
        const tx = db.transaction(OBJECT_STORE, "readwrite");
        const store = tx.objectStore(OBJECT_STORE);
        const req = store.put(E.clone(value), DRAFT_KEY);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error || new Error("idb write error")); };
        tx.onabort = function () { reject(tx.error || new Error("idb write abort")); };
        req.onerror = function () { reject(req.error || new Error("idb put error")); };
      } catch (err) {
        reject(err);
      }
    });
  }

  function idbDelete(db) {
    return new Promise(function (resolve) {
      try {
        const tx = db.transaction(OBJECT_STORE, "readwrite");
        tx.objectStore(OBJECT_STORE).delete(DRAFT_KEY);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { resolve(); };
        tx.onabort = function () { resolve(); };
      } catch (err) {
        resolve();
      }
    });
  }

  function readLocalLegacy() {
    try {
      const raw = localStorage.getItem(E.STORE);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.windows) || !parsed.terminal) return null;
      return parsed;
    } catch (err) {
      return null;
    }
  }

  function writeLocalFallback(draftObj) {
    try {
      localStorage.setItem(E.STORE, JSON.stringify(draftObj));
      return true;
    } catch (err) {
      E.setStatus("не удалось сохранить черновик в браузере (возможно, переполнена память)", "err");
      return false;
    }
  }

  async function load() {
    const db = await openDb();
    if (!db) {
      return readLocalLegacy();
    }

    try {
      const existing = await idbGet(db);
      if (existing && Array.isArray(existing.windows) && existing.terminal) {
        return existing;
      }

      /* Одноразовая миграция старого черновика из localStorage в IndexedDB. */
      const legacy = readLocalLegacy();
      if (legacy) {
        try {
          await idbPut(db, legacy);
          try {
            localStorage.removeItem(E.STORE);
          } catch (err) {
            /* очистка старого ключа необязательна */
          }
        } catch (err) {
          /* даже если запись не удалась, вернём данные в сессию */
        }
        return legacy;
      }

      return null;
    } catch (err) {
      return readLocalLegacy();
    }
  }

  async function save(draftObj) {
    if (!draftObj) return false;
    const db = await openDb();
    if (!db) {
      return writeLocalFallback(draftObj);
    }

    try {
      await idbPut(db, draftObj);
      try {
        localStorage.removeItem(E.STORE);
      } catch (err) {
        /* молча игнорируем */
      }
      return true;
    } catch (err) {
      return writeLocalFallback(draftObj);
    }
  }

  async function clear() {
    const db = await openDb();
    if (db) await idbDelete(db);
    try {
      localStorage.removeItem(E.STORE);
    } catch (err) {
      /* молча игнорируем */
    }
  }

  E.storage = {
    load: load,
    save: save,
    clear: clear
  };
})();
