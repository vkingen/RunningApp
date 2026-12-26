import { DatabaseSync } from 'node:sqlite';

/** The "disk" outlives the app's modules, so a restarted app finds its data again. */
const phoneDisk = globalThis as { disk?: DatabaseSync };

export function openDatabaseSync() {
  const sqlite = (phoneDisk.disk ??= new DatabaseSync(':memory:'));
  return {
    execSync: (sql: string) => sqlite.exec(sql),
    withTransactionSync: (task: () => void) => {
      sqlite.exec('BEGIN');
      try {
        task();
        sqlite.exec('COMMIT');
      } catch (e) {
        sqlite.exec('ROLLBACK');
        throw e;
      }
    },
    runSync: (sql: string, ...params: any[]) => ({
      lastInsertRowId: Number(sqlite.prepare(sql).run(...params.flat()).lastInsertRowid),
    }),
    getFirstSync: (sql: string, ...params: any[]) => sqlite.prepare(sql).get(...params) ?? null,
    getAllSync: (sql: string, ...params: any[]) => sqlite.prepare(sql).all(...params),
  };
}
