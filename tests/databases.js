// Runs a test against both databases the app can use: SQLite, and Postgres
// (PGlite, a real Postgres in memory, standing in for Neon).
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { openDb, POSTGRES_ID } from '../server/db.js';

// Each calls fn(open), where open() opens the same database every time.
async function withSqlite(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'fp-test-'));
  const opened = [];
  try {
    await fn(async () => {
      opened.push(await openDb({ file: join(dir, 'sub', 'test.sqlite') }));
      return opened.at(-1);
    });
  } finally {
    for (const db of opened) await db.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

async function withPostgres(fn) {
  const pg = new PGlite();
  const driver = {
    autoId: POSTGRES_ID,
    query: async (sql, args) => (await pg.query(sql, args)).rows,
    batch: (statements) =>
      pg.transaction(async (tx) => {
        for (const [sql, args] of statements) await tx.query(sql, args);
      }),
    close: async () => {},
  };
  try {
    await fn(() => openDb({ driver }));
  } finally {
    await pg.close();
  }
}

export const databases = [['sqlite', withSqlite], ['postgres', withPostgres]];
