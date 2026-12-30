let opening;
function database() {
  if (!opening)
    opening = new Promise((resolve, reject) => {
      const request = indexedDB.open("poster-posts", 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore("drafts", { keyPath: "id" });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        opening = null;
        reject(request.error);
      };
      request.onblocked = () => {
        opening = null;
        reject(new Error("Draft storage is blocked by another tab."));
      };
    });
  return opening;
}

export async function drafts(scope, project) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("drafts", project ? "readwrite" : "readonly");
    const store = tx.objectStore("drafts");
    const query = project
      ? store.put({ ...project, scope, modified: Date.now() })
      : store.getAll();
    tx.oncomplete = () =>
      resolve(
        project
          ? null
          : query.result
              .filter((d) => d.scope === scope)
              .sort((a, b) => b.modified - a.modified),
      );
    tx.onabort = () => reject(tx.error);
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteDraft(id) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("drafts", "readwrite");
    tx.objectStore("drafts").delete(id);
    tx.oncomplete = () => resolve(true);
    tx.onabort = () => reject(tx.error);
    tx.onerror = () => reject(tx.error);
  });
}

export async function duplicateDraft(scope, draft) {
  const copy = {
    ...draft,
    id: crypto.randomUUID(),
    name: ((draft.name || "Untitled post").trim() + " (copy)").slice(0, 60),
    demo: false,
    modified: Date.now(),
  };
  await drafts(scope, copy);
  return copy;
}

// Separate IndexedDB database so existing v1 draft stores remain untouched.
let stickerOpening;
function stickerDatabase() {
  if (!stickerOpening)
    stickerOpening = new Promise((resolve, reject) => {
      const request = indexedDB.open("poster-stickers", 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore("stickers", { keyPath: "id" });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        stickerOpening = null;
        reject(request.error);
      };
    });
  return stickerOpening;
}

export async function loadStickerLibrary(scope) {
  try {
    const db = await stickerDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("stickers", "readonly");
      const query = tx.objectStore("stickers").getAll();
      tx.oncomplete = () =>
        resolve(
          query.result
            .filter((s) => s.scope === scope)
            .sort((a, b) => b.created - a.created),
        );
      tx.onabort = () => reject(tx.error);
    });
  } catch {
    return [];
  }
}

export async function saveStickerToLibrary(scope, src) {
  const item = { id: crypto.randomUUID(), scope, src, created: Date.now() };
  try {
    const db = await stickerDatabase();
    await new Promise((resolve, reject) => {
      const tx = db.transaction("stickers", "readwrite");
      tx.objectStore("stickers").put(item);
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
  } catch {
    /* Fall back gracefully if storage unavailable; draft still keeps project.custom. */
  }
  return item;
}

export async function removeStickerFromLibrary(id) {
  try {
    const db = await stickerDatabase();
    await new Promise((resolve, reject) => {
      const tx = db.transaction("stickers", "readwrite");
      tx.objectStore("stickers").delete(id);
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
  } catch {
    /* Ignore storage cleanup failures. */
  }
}
