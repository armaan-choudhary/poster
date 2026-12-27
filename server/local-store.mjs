import { DatabaseSync } from "node:sqlite";
export function storage(path) {
  const db = new DatabaseSync(path);
  db.exec("CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY,v TEXT)");
  const get = db.prepare("select v from kv where k=?");
  const put = db.prepare("insert or replace into kv values (?,?)");
  return {
    read: (k) => JSON.parse(get.get(k)?.v || "null"),
    write: (k, v) => put.run(k, JSON.stringify(v)),
    close: () => db.close(),
  };
}
