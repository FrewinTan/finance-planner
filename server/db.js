// The app's saved data: a SQLite file on this computer, or a Neon (Postgres)
// database when deployed. All the SQL here works in both; only the backup ids
// are declared differently.
//
// Each top-level part of the app's state (transactions, budgets, plan, …) is one
// row of the `state` table, stored as JSON, so a save only rewrites the parts
// that changed. The `backups` table keeps copies of the whole state: one is
// taken when a save comes in and the newest copy is older than BACKUP_EVERY_MS,
// and the newest KEEP_BACKUPS are kept. `auth` has one row: see auth.js.
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export const BACKUP_EVERY_MS = 6 * 60 * 60 * 1000;
export const KEEP_BACKUPS = 30;

const schema = (autoId) => [
  ['CREATE TABLE IF NOT EXISTS state (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL)'],
  [`CREATE TABLE IF NOT EXISTS backups (id ${autoId}, taken_at TEXT NOT NULL, data TEXT NOT NULL)`],
  [`CREATE TABLE IF NOT EXISTS auth (id INTEGER PRIMARY KEY CHECK (id = 1), last_step BIGINT NOT NULL DEFAULT 0,
     fails INTEGER NOT NULL DEFAULT 0, locked_until BIGINT NOT NULL DEFAULT 0)`],
  ['INSERT INTO auth (id) VALUES (1) ON CONFLICT DO NOTHING'],
];

// A driver runs SQL with $1, $2… arguments: query(sql, args) gives the rows, and
// batch([[sql, args], …]) runs several statements, all or nothing.
async function sqliteDriver(file) {
  const { DatabaseSync } = await import('node:sqlite');
  mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL');
  const query = (sql, args = []) => {
    const named = Object.fromEntries(args.map((v, i) => [`$${i + 1}`, v]));
    return args.length ? db.prepare(sql).all(named) : db.prepare(sql).all();
  };
  return {
    autoId: 'INTEGER PRIMARY KEY AUTOINCREMENT',
    query: async (sql, args) => query(sql, args),
    batch: async (statements) => {
      db.exec('BEGIN IMMEDIATE');
      try {
        for (const [sql, args] of statements) query(sql, args);
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
    close: async () => db.close(),
  };
}

export const POSTGRES_ID = 'BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY';

async function neonDriver(url) {
  const { neon } = await import('@neondatabase/serverless');
  const sql = neon(url);
  return {
    autoId: POSTGRES_ID,
    query: (text, args) => sql.query(text, args),
    batch: (statements) => sql.transaction(statements.map(([text, args]) => sql.query(text, args))),
    close: async () => {}, // each query is its own HTTPS request
  };
}

// Give { file } for SQLite or { url } for Neon. (Tests pass their own driver.)
export async function openDb({ file, url, driver }) {
  const { autoId, query, batch, close } = driver || (url ? await neonDriver(url) : await sqliteDriver(file));
  await batch(schema(autoId));

  // The whole saved state, or null when nothing has been saved yet.
  async function read() {
    const rows = await query('SELECT key, value, updated_at FROM state');
    if (!rows.length) return null;
    const state = {};
    let savedAt = '';
    for (const r of rows) {
      state[r.key] = JSON.parse(r.value);
      if (r.updated_at > savedAt) savedAt = r.updated_at;
    }
    return { state, savedAt };
  }

  async function backup(now = new Date()) {
    const current = await read();
    if (!current) return false;
    await batch([
      ['INSERT INTO backups (taken_at, data) VALUES ($1, $2)', [now.toISOString(), JSON.stringify(current.state)]],
      ['DELETE FROM backups WHERE id NOT IN (SELECT id FROM backups ORDER BY id DESC LIMIT $1)', [KEEP_BACKUPS]],
    ]);
    return true;
  }

  // Saves the given parts ({ key: value }); a value of undefined removes that part.
  // Everything is written in one transaction, so a save is all or nothing.
  async function write(changes, now = new Date()) {
    const at = now.toISOString();
    const keys = Object.keys(changes);
    if (!keys.length) return { savedAt: at, keys };
    const [last] = await query('SELECT taken_at FROM backups ORDER BY id DESC LIMIT 1');
    if (!last || now - new Date(last.taken_at) >= BACKUP_EVERY_MS) await backup(now);
    await batch(
      keys.map((k) =>
        changes[k] === undefined
          ? ['DELETE FROM state WHERE key = $1', [k]]
          : [
              `INSERT INTO state (key, value, updated_at) VALUES ($1, $2, $3)
               ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
              [k, JSON.stringify(changes[k]), at],
            ],
      ),
    );
    return { savedAt: at, keys };
  }

  // Puts a backup back as the current state (the current state is backed up first).
  async function restore(id, now = new Date()) {
    if (!Number.isSafeInteger(id)) return false;
    const [row] = await query('SELECT data FROM backups WHERE id = $1', [id]);
    if (!row) return false;
    await backup(now);
    const data = JSON.parse(row.data);
    const current = (await read())?.state || {};
    const removed = Object.keys(current).filter((k) => !(k in data));
    await write({ ...data, ...Object.fromEntries(removed.map((k) => [k, undefined])) }, now);
    return true;
  }

  async function backups() {
    const rows = await query('SELECT id, taken_at, length(data) AS bytes FROM backups ORDER BY id DESC');
    return rows.map((r) => ({ id: Number(r.id), takenAt: r.taken_at, bytes: Number(r.bytes) }));
  }

  return { query, read, write, backup, restore, backups, close };
}
