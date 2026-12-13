import { Global, Module } from '@nestjs/common';
import { ACCESO } from '../../plataforma/acceso';
import { Identidad } from './application/identidad';
import { PROVEEDOR_IDENTIDAD, ProveedorIdentidad, REPOSITORIO_IDENTIDAD, RepositorioIdentidad } from './application/puertos';
import { IdentidadController } from './infrastructure/identidad.controller';
import { IdentidadPrismaRepo } from './infrastructure/identidad.prisma-repo';
import { ProveedorLocal } from './infrastructure/proveedor-local.adapter';
import { ProveedorSupabase } from './infrastructure/proveedor-supabase.adapter';

function proveedor(repo: RepositorioIdentidad): ProveedorIdentidad {
  const e = process.env;
  if (e.AUTH_MODE === 'local' && e.NODE_ENV !== 'production') return new ProveedorLocal(e.DEV_PASSWORD ?? '', e.JWT_SECRET ?? '', repo);
  if (e.AUTH_MODE === 'supabase' && e.SUPABASE_URL && e.SUPABASE_PUBLISHABLE_KEY) return new ProveedorSupabase(e.SUPABASE_URL, e.SUPABASE_PUBLISHABLE_KEY, e.SUPABASE_SECRET_KEY);
  throw new Error('Configura AUTH_MODE=supabase con SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY (local solo fuera de producción)');
}

@Global()
@Module({
  controllers: [IdentidadController],
  providers: [
    { provide: REPOSITORIO_IDENTIDAD, useClass: IdentidadPrismaRepo },
    { provide: PROVEEDOR_IDENTIDAD, useFactory: proveedor, inject: [REPOSITORIO_IDENTIDAD] },
    { provide: Identidad, useFactory: (p: ProveedorIdentidad, r: RepositorioIdentidad) => new Identidad(p, r), inject: [PROVEEDOR_IDENTIDAD, REPOSITORIO_IDENTIDAD] },
    { provide: ACCESO, useExisting: Identidad },
  ],
  exports: [Identidad, ACCESO],
})
export class IdentidadModule {}
