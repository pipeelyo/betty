import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { expect, it } from 'vitest';

const src = join(__dirname, '../src');
const archivos = (readdirSync(src, { recursive: true }) as string[]).filter((f) => f.endsWith('.ts'));
const importes = (f: string) => [...readFileSync(join(src, f), 'utf8').matchAll(/from '([^']+)'/g)].map((m) => m[1]);
const modulo = (f: string) => /^modules\/([^/]+)/.exec(f)?.[1];

it('los módulos solo se usan por su index.ts (ADR-013)', () => {
  const faltas: string[] = [];
  for (const f of archivos)
    for (const i of importes(f).filter((i) => i.startsWith('.'))) {
      const destino = relative(src, resolve(src, f, '..', i));
      const m = modulo(destino);
      if (m && m !== modulo(f) && destino !== `modules/${m}`) faltas.push(`${f} → ${i}`);
      if (!m && modulo(f) === undefined) continue;
      if (/\/(domain|application)\//.test(f) && !/\/(domain|application)\//.test(destino)) faltas.push(`${f} → ${i}`);
    }
  expect(faltas).toEqual([]);
});

it('el dominio y la aplicación no conocen frameworks; Prisma vive en plataforma', () => {
  const faltas = archivos.flatMap((f) =>
    importes(f)
      .filter((i) => (/\/(domain|application)\//.test(f) && !i.startsWith('.') && i !== '@betty/contracts') || (i === '@prisma/client' && !f.startsWith('plataforma/')))
      .map((i) => `${f} → ${i}`),
  );
  expect(faltas).toEqual([]);
});
