import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';

dotenv.config({ path: fileURLToPath(new URL('.env', import.meta.url)) });
// A local project key takes precedence over a stale shell credential.
if (!process.env.VERCEL) {
  const local = dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), processEnv: {} });
  if (local.parsed?.GROQ_API_KEY) process.env.GROQ_API_KEY = local.parsed.GROQ_API_KEY;
}
const port = process.env.PORT || 3000;
const app = createApp({ mlUrl: process.env.VERCEL ? undefined : process.env.ML_URL });
export default app;
if (!process.env.VERCEL) {
  app.listen(port, () => console.log(`Express listening on http://localhost:${port}`));
}
