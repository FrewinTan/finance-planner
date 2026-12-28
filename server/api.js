// The app's API, used by the local Vite server (vite.config.js) and by Vercel
// (api/index.js).
//
//   GET  /api/auth                 → { required, signedIn, storage, problem? }
//   POST /api/auth/login  { password, code } → signs in
//   POST /api/auth/logout
//
// Everything below needs a session once a password and authenticator are set up:
//
//   GET  /api/state                → { state, savedAt } (state is null when nothing is saved yet)
//   PUT  /api/state  { changes }   → { savedAt, keys }  saves the given parts of the state
//   GET  /api/state/backups        → [{ id, takenAt, bytes }]
//   POST /api/state/backups        → takes a backup now
//   POST /api/state/restore { id } → puts that backup back
//   GET  /api/quote?symbol=ES3.SI  → Yahoo Finance's answer for that symbol
//   GET  /api/history?symbol=ES3.SI&range=1y → { currency, points: [[day, close]] }
import { openDb } from './db.js';
import { signIn, sessionCookie, clearedCookie, hasSession } from './auth.js';

const MAX_BODY = 50 * 1024 * 1024;
const fail = (status, message) => Object.assign(new Error(message), { status });

async function readJson(req) {
  let text = '';
  if ('body' in req) {
    // Vercel has already read the body (and parsed it, when it was JSON).
    let body;
    try {
      body = req.body;
    } catch {
      throw fail(400, 'Not JSON');
    }
    if (body && typeof body === 'object' && !Buffer.isBuffer(body)) return body;
    text = String(body ?? '');
  } else {
    const chunks = [];
    let size = 0;
    for await (const c of req) {
      size += c.length;
      if (size > MAX_BODY) throw fail(413, 'Too large');
      chunks.push(c);
    }
    text = Buffer.concat(chunks).toString('utf8');
  }
  try {
    return (text && JSON.parse(text)) || {};
  } catch {
    throw fail(400, 'Not JSON');
  }
}

const send = (res, status, body) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
};

// Yahoo can't be called from a browser (no CORS), so the server asks for it.
// Only the ticker symbol is sent.
async function quote(res, symbol) {
  if (!/^[\w.^=-]{1,30}$/.test(symbol || '')) return send(res, 400, { error: 'Not a ticker symbol' });
  let answer;
  try {
    answer = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=1d`, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return send(res, 502, { error: "Couldn't reach Yahoo Finance" });
  }
  return send(res, answer.status, await answer.json().catch(() => ({ error: 'Unexpected answer from Yahoo Finance' })));
}

// Closing prices over a range, one a day (one a week for five years), by the
// exchange's own calendar day.
const HISTORY = { '1mo': '1d', '3mo': '1d', '6mo': '1d', '1y': '1d', '5y': '1wk' };
async function history(res, symbol, range) {
  if (!/^[\w.^=-]{1,30}$/.test(symbol || '')) return send(res, 400, { error: 'Not a ticker symbol' });
  if (!HISTORY[range]) return send(res, 400, { error: 'Unknown range' });
  let answer;
  try {
    answer = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=${HISTORY[range]}`, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return send(res, 502, { error: "Couldn't reach Yahoo Finance" });
  }
  const body = await answer.json().catch(() => null);
  const result = body?.chart?.result?.[0];
  if (!answer.ok || !result) return send(res, answer.ok ? 404 : answer.status, { error: 'No price history found' });
  const offset = result.meta?.gmtoffset || 0;
  const closes = result.indicators?.quote?.[0]?.close || [];
  const points = [];
  (result.timestamp || []).forEach((t, i) => {
    if (closes[i] == null) return;
    const day = new Date((t + offset) * 1000).toISOString().slice(0, 10);
    if (points.at(-1)?.[0] === day) points[points.length - 1][1] = closes[i];
    else points.push([day, closes[i]]);
  });
  return send(res, 200, { currency: result.meta?.currency || null, points });
}

// db: where to save, as openDb takes it. hosted: on the internet, where the app
// refuses to run without sign-in and a hosted database.
export function createApi({ db: target, passwordHash, totpSecret, hosted = false }) {
  let opening;
  const open = () => (opening ??= openDb(target).catch((e) => {
    opening = undefined; // try again on the next request
    throw e;
  }));
  const login = passwordHash || totpSecret ? { passwordHash, totpSecret } : null;
  const missing = [
    (login || hosted) && !passwordHash && 'PASSWORD_HASH',
    (login || hosted) && !totpSecret && 'TOTP_SECRET',
    hosted && !target.url && 'DATABASE_URL',
  ].filter(Boolean);
  const problem = missing.length ? `Not set: ${missing.join(', ')}.` : null;

  async function handle(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const route = `${req.method} ${url.pathname.replace(/\/$/, '')}`;

    // Only this site's own pages may change anything.
    const { origin, host } = req.headers;
    if (req.method !== 'GET' && origin && new URL(origin).host !== host) throw fail(403, 'Wrong origin');

    const signedIn = !problem && (!login || hasSession(login, req.headers.cookie));
    if (route === 'GET /api/auth') {
      return send(res, 200, { required: Boolean(login), signedIn, storage: target.url ? 'cloud' : 'file', ...(problem && { problem }) });
    }
    if (problem) throw fail(503, problem);
    if (route === 'POST /api/auth/login' && login) {
      const { password, code } = await readJson(req);
      const result = await signIn(await open(), login, { password: String(password ?? ''), code: String(code ?? '').replace(/\s/g, '') });
      if (result.ok) res.setHeader('Set-Cookie', sessionCookie(login, { secure: hosted }));
      return send(res, result.ok ? 200 : result.lockedUntil ? 429 : 401, result);
    }
    if (route === 'POST /api/auth/logout') {
      res.setHeader('Set-Cookie', clearedCookie({ secure: hosted }));
      return send(res, 200, { ok: true });
    }
    if (!signedIn) throw fail(401, 'Sign in first');

    if (route === 'GET /api/quote') return quote(res, url.searchParams.get('symbol'));
    if (route === 'GET /api/history') return history(res, url.searchParams.get('symbol'), url.searchParams.get('range'));

    const db = await open();
    switch (route) {
      case 'GET /api/state':
        return send(res, 200, (await db.read()) || { state: null, savedAt: null });
      case 'PUT /api/state': {
        const { changes } = await readJson(req);
        if (!changes || typeof changes !== 'object' || Array.isArray(changes)) throw fail(400, 'Expected { changes: { … } }');
        return send(res, 200, await db.write(changes));
      }
      case 'GET /api/state/backups':
        return send(res, 200, await db.backups());
      case 'POST /api/state/backups':
        return send(res, 200, { ok: await db.backup() });
      case 'POST /api/state/restore': {
        const { id } = await readJson(req);
        if (!(await db.restore(Number(id)))) throw fail(404, 'No such backup');
        return send(res, 200, { ok: true });
      }
      default:
        throw fail(404, 'Not found');
    }
  }

  const api = async (req, res) => {
    try {
      await handle(req, res);
    } catch (e) {
      if (!e.status) console.error(e);
      send(res, e.status || 500, { error: e.status ? e.message : 'Something went wrong on the server' });
    }
  };
  api.close = async () => (await opening)?.close();
  return api;
}
