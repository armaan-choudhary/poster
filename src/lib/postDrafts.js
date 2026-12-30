let opening;
function database() {
  if (!opening)
    opening = new Promise((resolve, reject) => {
      const request = indexedDB.open("poster-posts", 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore("drafts", { keyPath: "id" });
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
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
  });
}
