import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { createApi } from '../server/api.js';
import { checkPassword, codeAt, hashPassword, hasSession, matchStep, newSecret, sessionCookie, signIn } from '../server/auth.js';
import { databases } from './databases.js';

const RFC_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'; // "12345678901234567890"
const MINUTE = 60_000;
const PASSWORD = 'made-up password';
const LOGIN = { passwordHash: await hashPassword(PASSWORD), totpSecret: RFC_SECRET };
const codeNow = (now = Date.now()) => codeAt(RFC_SECRET, Math.floor(now / 30_000));

// Runs fn(call) against a real HTTP server with a temporary database.
async function withApi(options, fn) {
  const dir = mkdtempSync(join(tmpdir(), 'fp-test-'));
  const api = createApi({ db: { file: join(dir, 'test.sqlite') }, ...options });
  const server = createServer(api);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, path, body, headers = {}) => {
    const res = await fetch(base + path, { method, headers, body: typeof body === 'object' ? JSON.stringify(body) : body });
    return { status: res.status, body: await res.json(), cookie: res.headers.get('set-cookie') };
  };
  try {
    await fn(call);
  } finally {
    server.close();
    await api.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

test('totp: matches the RFC 6238 test vectors', () => {
  for (const [seconds, code] of [[59, '287082'], [1111111109, '081804'], [1111111111, '050471'], [1234567890, '005924'], [2000000000, '279037'], [20000000000, '353130']]) {
    assert.equal(codeAt(RFC_SECRET, Math.floor(seconds / 30)), code);
  }
});

test('totp: accepts a clock one step off, nothing further', () => {
  const now = 1_800_000_000_000;
  const step = now / 30_000;
  for (const d of [-1, 0, 1]) assert.equal(matchStep(RFC_SECRET, codeAt(RFC_SECRET, step + d), now), step + d);
  for (const d of [-2, 2]) assert.equal(matchStep(RFC_SECRET, codeAt(RFC_SECRET, step + d), now), null);
  for (const bad of ['', '12345', '1234567', 'abcdef']) assert.equal(matchStep(RFC_SECRET, bad, now), null);
  assert.match(newSecret(), /^[A-Z2-7]{32}$/);
});

for (const [name, withDb] of databases) {
  test(`sign-in (${name}): needs both factors, and each code works once`, () =>
    withDb(async (open) => {
      const db = await open();
      const now = 1_800_000_000_000;
      const code = codeAt(RFC_SECRET, now / 30_000);
      for (const password of ['', 'wrong password', 'x'.repeat(5000)]) assert.deepEqual(await signIn(db, LOGIN, { password, code }, now), { ok: false });
      // A wrong password doesn't use the code up.
      assert.deepEqual(await signIn(db, LOGIN, { password: PASSWORD, code }, now), { ok: true });
      assert.deepEqual(await signIn(db, LOGIN, { password: PASSWORD, code }, now + 1000), { ok: false });
    }));

  test(`sign-in (${name}): wrong codes lock it, for longer each time, even when sent together`, () =>
    withDb(async (open) => {
      const db = await open();
      let now = 1_800_000_000_000;
      const guesses = await Promise.all(Array.from({ length: 20 }, () => signIn(db, LOGIN, { password: PASSWORD, code: 'wrong!' }, now)));
      assert.equal(guesses.filter((g) => !g.lockedUntil).length, 4); // the fifth locks
      const right = () => codeAt(RFC_SECRET, Math.floor(now / 30_000));
      assert.deepEqual(await signIn(db, LOGIN, { password: PASSWORD, code: right() }, now), { ok: false, lockedUntil: now + 15 * MINUTE });
      now += 15 * MINUTE;
      for (let i = 0; i < 4; i++) await signIn(db, LOGIN, { password: PASSWORD, code: 'wrong!' }, now);
      assert.equal((await signIn(db, LOGIN, { password: PASSWORD, code: 'wrong!' }, now)).lockedUntil, now + 30 * MINUTE);
      now += 30 * MINUTE;
      assert.deepEqual(await signIn(db, LOGIN, { password: PASSWORD, code: right() }, now), { ok: true }); // and the count starts over
      assert.deepEqual(await signIn(db, LOGIN, { password: PASSWORD, code: 'wrong!' }, now), { ok: false });
      // Keep failing: the wait doubles up to a day and no further.
      const waits = [];
      for (let n = 0; n < 9; n++) {
        let last;
        for (let i = 0; i < 5 && !last?.lockedUntil; i++) last = await signIn(db, LOGIN, { password: PASSWORD, code: 'wrong!' }, now);
        waits.push((last.lockedUntil - now) / MINUTE);
        now = last.lockedUntil;
      }
      assert.deepEqual(waits, [15, 30, 60, 120, 240, 480, 960, 1440, 1440]);
    }));
}

test('session cookie: signed, expires, and tied to both factors', () => {
  const now = 1_800_000_000_000;
  const full = sessionCookie(LOGIN, { secure: true, now });
  assert.match(full, /HttpOnly; SameSite=Strict; Max-Age=1209600; Secure$/);
  const cookie = full.split(';')[0];
  assert.ok(hasSession(LOGIN, `other=1; ${cookie}`, now));
  assert.ok(!hasSession(LOGIN, cookie, now + 15 * 24 * 60 * MINUTE));
  assert.ok(!hasSession({ ...LOGIN, totpSecret: newSecret() }, cookie, now));
  assert.ok(!hasSession({ ...LOGIN, passwordHash: 'scrypt:other:hash' }, cookie, now));
  assert.ok(!hasSession(LOGIN, cookie.replace('=1', '=9'), now)); // a later expiry, forged
  for (const bad of [undefined, '', 'fp_session=', 'fp_session=.', 'fp_session=9999999999999.']) assert.ok(!hasSession(LOGIN, bad, now));
});

test('api: saves and reads state', () =>
  withApi({}, async (call) => {
    assert.deepEqual((await call('GET', '/api/auth')).body, { required: false, signedIn: true, storage: 'file' });
    assert.deepEqual((await call('GET', '/api/state')).body, { state: null, savedAt: null });
    assert.deepEqual((await call('PUT', '/api/state', { changes: { goals: [{ id: 'g1' }] } })).body.keys, ['goals']);
    assert.deepEqual((await call('GET', '/api/state')).body.state, { goals: [{ id: 'g1' }] });
    assert.equal((await call('PUT', '/api/state', 'nope')).status, 400);
    assert.equal((await call('PUT', '/api/state', { changes: [1] })).status, 400);
    assert.equal((await call('GET', '/api/quote?symbol=../x')).status, 400);
    assert.equal((await call('GET', '/api/other')).status, 404);
    assert.equal((await call('PUT', '/api/state', { changes: {} }, { origin: 'https://elsewhere.example' })).status, 403);
  }));

test('api: everything but sign-in needs a session once it is set up', () =>
  withApi(LOGIN, async (call) => {
    assert.deepEqual((await call('GET', '/api/auth')).body, { required: true, signedIn: false, storage: 'file' });
    for (const [method, path] of [['GET', '/api/state'], ['PUT', '/api/state'], ['GET', '/api/state/'], ['GET', '/api/state/backups'], ['POST', '/api/state/backups'], ['POST', '/api/state/restore'], ['GET', '/api/quote?symbol=ABC'], ['GET', '/api/other']]) {
      assert.equal((await call(method, path)).status, 401, `${method} ${path}`);
    }
    for (const body of [{}, { code: codeNow() }, { password: PASSWORD }, { password: 'wrong', code: codeNow() }]) {
      assert.equal((await call('POST', '/api/auth/login', body)).status, 401);
    }
    const login = await call('POST', '/api/auth/login', { password: PASSWORD, code: codeNow() });
    assert.equal(login.status, 200);
    const headers = { cookie: login.cookie.split(';')[0] };
    assert.equal((await call('GET', '/api/state', undefined, headers)).status, 200);
    assert.equal((await call('GET', '/api/auth', undefined, headers)).body.signedIn, true);
    assert.match((await call('POST', '/api/auth/logout')).cookie, /^fp_session=; .*Max-Age=0/);
  }));

test('password: hashed with its own salt, and checked', async () => {
  assert.notEqual(LOGIN.passwordHash, await hashPassword(PASSWORD));
  assert.ok(!LOGIN.passwordHash.includes('$'));
  assert.equal(await checkPassword(LOGIN.passwordHash, PASSWORD), true);
  assert.equal(await checkPassword(LOGIN.passwordHash, `${PASSWORD} `), false);
  await assert.rejects(checkPassword('not a hash', PASSWORD));
});

test('api: refuses to run half set up', async () => {
  const url = 'https://db.example';
  for (const [options, missing] of [
    [{ hosted: true, db: { url } }, 'PASSWORD_HASH, TOTP_SECRET'],
    [{ hosted: true, db: { url }, totpSecret: RFC_SECRET }, 'PASSWORD_HASH'],
    [{ hosted: true, db: {}, ...LOGIN }, 'DATABASE_URL'],
    [{ db: { file: 'unused' }, totpSecret: RFC_SECRET }, 'PASSWORD_HASH'],
    [{ db: { file: 'unused' }, passwordHash: LOGIN.passwordHash }, 'TOTP_SECRET'],
  ]) {
    const server = createServer(createApi(options));
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    const auth = await (await fetch(`${base}/api/auth`)).json();
    assert.equal(auth.signedIn, false);
    assert.equal(auth.problem, `Not set: ${missing}.`);
    assert.equal((await fetch(`${base}/api/state`)).status, 503);
    server.close();
  }
});
