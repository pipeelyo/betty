import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { baseLocal } from './base-local';

async function main() {
  const env = join(__dirname, '../.env');
  if (!existsSync(env)) {
    writeFileSync(env, `AUTH_MODE=local\nDEV_PASSWORD=${randomBytes(9).toString('base64url')}\nJWT_SECRET=${randomBytes(32).toString('hex')}\n`, { mode: 0o600 });
    console.log('Creé apps/api/.env; la contraseña de los usuarios de ejemplo es DEV_PASSWORD.');
  }
  process.loadEnvFile(env);
  if (!process.env.DATABASE_URL) process.env.DATABASE_URL = (await baseLocal(5433)).url;
  // Algunas herramientas definen PORT para la web: la API local usa siempre el suyo.
  process.env.PORT = process.env.API_PORT ?? '3001';
  await import('../src/main');
}
main().catch((error) => {
  console.error(error);
  process.exit(1);
});
