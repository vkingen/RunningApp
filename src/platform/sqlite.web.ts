/** PC version only: the same SQL database, running in the browser and saved in its own storage. */
type Value = string | number | null;
let sql: any = null;
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('RunningApp', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('files');
    open.onsuccess = () => resolve(open.result.transaction('files', mode).objectStore('files'));
    open.onerror = () => reject(open.error);
  });
}

async function readSaved(): Promise<Uint8Array | undefined> {
  const files = await store('readonly');
  return new Promise((resolve) => {
    const get = files.get('runs.db');
    get.onsuccess = () => resolve(get.result);
    get.onerror = () => resolve(undefined);
  });
}

function saveSoon() {
  if (saveTimer) return;
  saveTimer = setTimeout(async () => {
    saveTimer = undefined;
    try {
      const data = sql.export();
      // Exporting resets this setting, which deleting a run relies on.
      sql.run('PRAGMA foreign_keys = ON');
      (await store('readwrite')).put(data, 'runs.db');
    } catch {
      // Private windows may refuse storage. The app still works, it just forgets.
    }
  }, 2000);
}

export const storageReady = () => sql !== null;

export async function prepareStorage() {
  const SQL = await (window as any).initSqlJs();
  const saved = await readSaved().catch(() => undefined);
  sql = new SQL.Database(saved);
}

export async function clearStorage() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {}, 1e9);
  const files = await store('readwrite');
  await new Promise((done) => (files.delete('runs.db').onsuccess = done));
  window.location.reload();
}

export function openDatabaseSync(_name: string) {
  let inTransaction = false;
  const rows = (query: string, params: Value[]) => {
    const s = sql.prepare(query);
    s.bind(params);
    const result: any[] = [];
    while (s.step()) result.push(s.getAsObject());
    s.free();
    return result;
  };
  return {
    execSync: (query: string) => void sql.exec(query),
    withTransactionSync(task: () => void) {
      sql.exec('BEGIN');
      inTransaction = true;
      try {
        task();
        sql.exec('COMMIT');
      } catch (e) {
        sql.exec('ROLLBACK');
        throw e;
      } finally {
        inTransaction = false;
        saveSoon();
      }
    },
    runSync(query: string, ...params: any[]) {
      sql.run(query, params.flat());
      if (!inTransaction) saveSoon();
      return { lastInsertRowId: sql.exec('SELECT last_insert_rowid()')[0].values[0][0] as number };
    },
    getFirstSync: (query: string, ...params: any[]) => rows(query, params.flat())[0] ?? null,
    getAllSync: (query: string, ...params: any[]) => rows(query, params.flat()),
  };
}
