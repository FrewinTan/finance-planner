// npm run copy-to-cloud: copies data/finance.sqlite into the Neon database
// named in .env.local. The local file is only read. It won't touch a database
// that already has data unless you add -- --overwrite (which backs it up first).
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { openDb } from '../server/db.js';

const root = new URL('../', import.meta.url);
const envFile = fileURLToPath(new URL('.env.local', root));
if (existsSync(envFile)) process.loadEnvFile(envFile);
const url = process.env.DATABASE_URL;
const file = process.env.FINANCE_DB || fileURLToPath(new URL('data/finance.sqlite', root));

const stop = (message) => {
  console.error(message);
  process.exit(1);
};
if (!url) stop('Add DATABASE_URL to .env.local first.');
if (!existsSync(file)) stop(`No local data at ${file}.`);

const local = await openDb({ file });
const saved = await local.read();
await local.close();
if (!saved) stop('The local database is empty.');

const cloud = await openDb({ url });
if ((await cloud.read()) && !process.argv.includes('--overwrite')) {
  stop('The cloud database already has data. To replace it, run: npm run copy-to-cloud -- --overwrite');
}
await cloud.backup();
const { keys } = await cloud.write(saved.state);
await cloud.close();
console.log(`Copied ${keys.length} parts and ${saved.state.transactions?.length ?? 0} transactions to the cloud database.`);
