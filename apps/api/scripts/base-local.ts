import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

/** Postgres en memoria (PGlite) con las migraciones y datos de ejemplo. Se reinicia en cada arranque. */
export async function baseLocal(puerto: number) {
  const db = await PGlite.create();
  const dir = join(__dirname, '../prisma/migrations');
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(join(dir, f), 'utf8'));
  await db.exec(readFileSync(join(__dirname, '../prisma/semilla.sql'), 'utf8'));
  const server = new PGLiteSocketServer({ db, port: puerto, host: '127.0.0.1' });
  await server.start();
  return {
    url: `postgresql://postgres:postgres@127.0.0.1:${puerto}/postgres?sslmode=disable&pgbouncer=true&connection_limit=1`,
    db,
    async cerrar() {
      await server.stop();
      await db.close();
    },
  };
}
