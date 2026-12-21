import { useCallback, useEffect, useState } from 'react';
import { WalletIcon } from './Icons.jsx';
import { SIGNED_OUT } from '../lib/session.js';

// Shows the app once you're signed in, and the sign-in page until then. When
// sign-in isn't set up (only possible on your own computer) the app just opens.
// children: a function given the session, { required, storage }.
export default function Gate({ children }) {
  const [session, setSession] = useState(null);
  const [offline, setOffline] = useState(false);

  const check = useCallback(async () => {
    try {
      const res = await fetch('/api/auth', { cache: 'no-store' });
      if (!res.ok) throw new Error();
      setSession(await res.json());
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }, []);

  useEffect(() => {
    check();
    // Sent when you sign out, and when the server says the session has ended.
    const out = () => setSession((s) => s && { ...s, signedIn: false });
    window.addEventListener(SIGNED_OUT, out);
    return () => window.removeEventListener(SIGNED_OUT, out);
  }, [check]);

  if (session?.signedIn) return children(session);
  if (session?.problem) {
    return (
      <Page>
        <p>This deployment isn't set up yet. {session.problem} See “Deploy” in the README.</p>
      </Page>
    );
  }
  if (session) return <SignIn onDone={check} />;
  if (!offline) return null;
  return (
    <Page>
      <p>The server isn't answering.</p>
      <button className="primary" onClick={check}>Try again</button>
    </Page>
  );
}

function Page({ children }) {
  return (
    <main className="sign-in">
      <section className="card">
        <WalletIcon size={30} />
        <h1>Finance Planner</h1>
        {children}
      </section>
    </main>
  );
}

function SignIn({ onDone }) {
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, code }),
      });
      const result = await res.json();
      if (result.ok) return await onDone();
      setCode('');
      if (result.lockedUntil) {
        const time = new Date(result.lockedUntil).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' });
        setError(`Too many failed tries. Try again after ${time}.`);
      } else if (res.status === 401) {
        setError('Wrong password or code. Each code works once, so use a new one.');
      } else {
        setError('Something went wrong on the server. Try again.');
      }
    } catch {
      setError("The server isn't answering. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page>
      <form onSubmit={submit}>
        {/* Lets password managers file the password under a name. */}
        <input type="text" name="username" autoComplete="username" value="Finance Planner" readOnly hidden />
        <label>
          Password
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus />
        </label>
        <label>
          Authenticator code
          <input
            className="code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            required
          />
          <small>From Microsoft Authenticator</small>
        </label>
        <p className="bad" role="alert">{error}</p>
        <button className="primary" disabled={busy || !password || code.length !== 6}>{busy ? 'Checking…' : 'Sign in'}</button>
      </form>
    </Page>
  );
}
