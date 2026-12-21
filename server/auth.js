// Sign-in with a password and, as the second factor, a 6-digit code from
// Microsoft Authenticator or any other authenticator app (standard TOTP, RFC
// 6238: a new code every 30 seconds).
//
// `login` is { passwordHash, totpSecret }, from PASSWORD_HASH and TOTP_SECRET.
// The password itself is never stored. The key that signs the session cookie is
// derived from both, so changing either one signs every device out.
import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const STEP_MS = 30_000;
const SESSION_MS = 14 * 24 * 60 * 60 * 1000;
const COOKIE = 'fp_session';
// Five failed sign-ins lock it for 15 minutes; every five after that doubles the
// wait, up to a day.
const TRIES = 5;
const LOCK_MS = 15 * 60 * 1000;
const MAX_LOCK_MS = 24 * 60 * 60 * 1000;

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function fromBase32(text) {
  let bits = '';
  for (const c of text.toUpperCase().replace(/[\s=-]/g, '')) {
    const n = BASE32.indexOf(c);
    if (n < 0) throw new Error('TOTP_SECRET is not valid base32');
    bits += n.toString(2).padStart(5, '0');
  }
  return Buffer.from((bits.match(/.{8}/g) || []).map((b) => parseInt(b, 2)));
}

// A secret with 160 random bits, as RFC 4226 recommends.
export const newSecret = () => [...randomBytes(32)].map((b) => BASE32[b & 31]).join('');

export const otpauthUrl = (secret) => `otpauth://totp/Finance%20Planner?secret=${secret}&issuer=Finance%20Planner`;

export function codeAt(secret, step) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hash = createHmac('sha1', fromBase32(secret)).update(counter).digest();
  const at = hash[19] & 15;
  return String((hash.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

function same(a, b) {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
}

// ---- Password ----

export const MIN_PASSWORD = 10;
const COST = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }; // about 0.1 s per try
const derive = (password, salt) => promisify(scrypt)(password.normalize('NFKC'), salt, 32, COST);

// "scrypt:salt:key". No $ signs, which .env files would treat as variables.
export async function hashPassword(password) {
  const salt = randomBytes(16);
  return `scrypt:${salt.toString('base64url')}:${(await derive(password, salt)).toString('base64url')}`;
}

export async function checkPassword(hash, password) {
  const [kind, salt, key] = hash.split(':');
  if (kind !== 'scrypt' || !salt || !key) throw new Error('PASSWORD_HASH is not valid. Run npm run setup-auth.');
  if (!password || password.length > 200) return false;
  return same((await derive(password, Buffer.from(salt, 'base64url'))).toString('base64url'), key);
}

// ---- Codes ----

// The time step a code belongs to, or null if it's wrong. The steps just before
// and after now are accepted too, for phones whose clock is slightly off.
export function matchStep(secret, code, now = Date.now()) {
  if (!/^\d{6}$/.test(code)) return null;
  const step = Math.floor(now / STEP_MS);
  return [step, step - 1, step + 1].find((s) => same(codeAt(secret, s), code)) ?? null;
}

// ---- Signing in ----

// Checks a password and code together. Returns { ok: true } or
// { ok: false, lockedUntil? }, without saying which of the two was wrong. The
// attempt is counted before anything is checked, in one statement, so sending
// many guesses at once doesn't get around the limit.
export async function signIn(db, login, { password, code }, now = Date.now()) {
  const [attempt] = await db.query(
    `UPDATE auth SET fails = fails + 1,
       locked_until = CASE
         WHEN (fails + 1) % ${TRIES} <> 0 THEN locked_until
         WHEN fails + 1 >= ${TRIES * 8} THEN CAST($1 AS BIGINT) + ${MAX_LOCK_MS}
         ELSE CAST($1 AS BIGINT) + ${LOCK_MS} * (1 << ((fails + 1) / ${TRIES} - 1)) END
     WHERE id = 1 AND locked_until <= CAST($1 AS BIGINT) RETURNING locked_until`,
    [now],
  );
  if (!attempt) {
    const [lock] = await db.query('SELECT locked_until FROM auth WHERE id = 1');
    return { ok: false, lockedUntil: Number(lock.locked_until) };
  }
  const step = (await checkPassword(login.passwordHash, password)) ? matchStep(login.totpSecret, code, now) : null;
  if (step !== null) {
    // Each code works once: a step at or before the last one used is refused.
    const used = await db.query(
      'UPDATE auth SET last_step = CAST($1 AS BIGINT), fails = 0, locked_until = 0 WHERE id = 1 AND last_step < CAST($1 AS BIGINT) RETURNING id',
      [step],
    );
    if (used.length) return { ok: true };
  }
  const lockedUntil = Number(attempt.locked_until);
  return lockedUntil > now ? { ok: false, lockedUntil } : { ok: false };
}

const sign = (login, text) => {
  const key = createHmac('sha256', fromBase32(login.totpSecret)).update(`session:${login.passwordHash}`).digest();
  return createHmac('sha256', key).update(text).digest('base64url');
};

const cookie = (value, seconds, secure) =>
  `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${seconds}${secure ? '; Secure' : ''}`;

export function sessionCookie(login, { secure, now = Date.now() }) {
  const expires = String(now + SESSION_MS);
  return cookie(`${expires}.${sign(login, expires)}`, SESSION_MS / 1000, secure);
}

export const clearedCookie = ({ secure }) => cookie('', 0, secure);

export function hasSession(login, cookieHeader = '', now = Date.now()) {
  const value = cookieHeader.split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  const [expires, signature] = (value || '').split('.');
  return Boolean(signature) && same(signature, sign(login, expires)) && Number(expires) > now;
}
