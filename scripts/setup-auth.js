// npm run setup-auth: sets the password and links an authenticator app, which
// turns sign-in on. Add -- --password or -- --phone to change just one of them.
// Nothing is saved until everything checks out, including a code from your
// phone, so a failed scan can't lock you out.
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import qrcode from 'qrcode-terminal';
import {
  hashPassword,
  matchStep,
  MIN_PASSWORD,
  newSecret,
  otpauthUrl,
} from '../server/auth.js';

const file = fileURLToPath(new URL('../.env.local', import.meta.url));
const env = existsSync(file) ? readFileSync(file, 'utf8') : '';
const has = (name) => new RegExp(`^${name}=.`, 'm').test(env);
const flags = process.argv.slice(2);
const isSet = has('PASSWORD_HASH') && has('TOTP_SECRET');
if (isSet && !flags.length) {
  console.log('Sign-in is already set up. To change it, run one of these:');
  console.log('  npm run setup-auth -- --password   a new password');
  console.log('  npm run setup-auth -- --phone      a new phone');
  process.exit(1);
}

let hidden = false;
const output = new Writable({
  write(text, _, done) {
    if (!hidden) process.stdout.write(text);
    done();
  },
});
const lines = createInterface({
  input: process.stdin,
  output,
  terminal: process.stdin.isTTY,
});
const ask = async (question, { secret = false } = {}) => {
  const typed = lines.question(question); // shows the question straight away
  hidden = secret;
  const answer = await typed;
  hidden = false;
  if (secret) process.stdout.write('\n');
  return answer;
};
const quit = (message) => {
  console.log(`${message} Nothing was saved.`);
  process.exit(1);
};
lines.on('SIGINT', () => quit('\nStopped.'));

async function choosePassword() {
  for (let i = 0; i < 5; i++) {
    const password = await ask(
      `Choose a password (at least ${MIN_PASSWORD} characters, typing is hidden): `,
      { secret: true }
    );
    if (password.length < MIN_PASSWORD || password.length > 200)
      console.log(`Use ${MIN_PASSWORD} to 200 characters.`);
    else if (password !== (await ask('Type it again: ', { secret: true })))
      console.log("Those don't match.");
    else return hashPassword(password);
  }
  return quit('Too many tries.');
}

async function linkPhone() {
  const secret = newSecret();
  console.log(
    '\nIn Microsoft Authenticator: + → Other account → scan this code.\n'
  );
  qrcode.generate(otpauthUrl(secret), { small: true }, (qr) => console.log(qr));
  console.log(`Can't scan? Enter this key by hand: ${secret}\n`);
  for (let i = 0; i < 5; i++) {
    const code = (await ask('6-digit code from the app: ')).replace(/\s/g, '');
    if (matchStep(secret, code) !== null) return secret;
    console.log("That code doesn't match. Try the next one.");
  }
  return quit('Too many tries.');
}

const values = {};
if (!has('PASSWORD_HASH') || flags.includes('--password'))
  values.PASSWORD_HASH = await choosePassword();
if (!has('TOTP_SECRET') || flags.includes('--phone'))
  values.TOTP_SECRET = await linkPhone();
lines.close();
if (!Object.keys(values).length) quit('Unknown option.');

const kept = env
  .split('\n')
  .filter(
    (line) =>
      line && !Object.keys(values).some((name) => line.startsWith(`${name}=`))
  );
writeFileSync(
  file,
  [
    ...kept,
    ...Object.entries(values).map(([name, value]) => `${name}=${value}`),
    '',
  ].join('\n'),
  { mode: 0o600 }
);
chmodSync(file, 0o600);
console.log(
  '\nSaved to .env.local. The app now asks for your password and a code.'
);
console.log(
  `Using Vercel? Set the same ${Object.keys(values).join(' and ')} in the project's environment variables.`
);
