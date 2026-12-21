// Vercel's entry point: vercel.json sends every /api/… request here.
import { createApi } from '../server/api.js';

export default createApi({
  db: { url: process.env.DATABASE_URL },
  passwordHash: process.env.PASSWORD_HASH,
  totpSecret: process.env.TOTP_SECRET,
  hosted: true,
});
