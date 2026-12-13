import type { Solicitud } from '@betty/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { api } from '../../api/cliente';
import { Boton } from '../../ui/Boton';

export const TIPOS: Record<Solicitud['tipo'], string> = {
  mudanza: 'Mudanza',
  obra: 'Obra',
  mascota: 'Mascota',
  salon: 'Salón social',
  certificado_paz_y_salvo: 'Paz y salvo',
  certificado_estado_cuenta: 'Estado de cuenta',
  certificado_residencia: 'Certificado de residencia',
  certificado_plantilla: 'Certificado',
  reserva: 'Reserva',
};
const ESTADOS = {
  espera_propietario: ['Espera al propietario', 'bg-amber-100 text-amber-900'],
  espera_admin: ['Espera a la administración', 'bg-sky-100 text-sky-900'],
  aprobado: ['Aprobado', 'bg-green-100 text-green-900'],
  rechazado: ['Rechazado', 'bg-red-100 text-red-900'],
} as const;

export function Tarjeta({ solicitud: s, copropiedadId, titulo, detalle, children }: { solicitud: Solicitud; copropiedadId: string; titulo: string; detalle: string; children?: ReactNode }) {
  const cache = useQueryClient();
  const [motivo, setMotivo] = useState('');
  // La aprobación final de un certificado lo emite: va por documentos.
  const ruta = s.tipo.startsWith('certificado_') && s.estado === 'espera_admin' ? 'certificados' : 'solicitudes';
  const decidir = useMutation({
    meta: { ok: (_, aprueba) => (aprueba ? 'Solicitud aprobada' : 'Solicitud rechazada') },
    mutationFn: (aprueba: boolean) => api(`/${ruta}/${s.id}/decision`, { copropiedad: copropiedadId, cuerpo: { aprueba, ...(aprueba ? {} : { motivo }) } }),
    onSettled: () => cache.invalidateQueries(),
  });
  const [estado, color] = ESTADOS[s.estado];
  return (
    <li className="tarjeta space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <strong>
          {titulo} · {s.unidad}
        </strong>
        <span className={`rounded-full px-2 py-0.5 text-sm ${color}`}>{estado}</span>
        <span className="ml-auto text-sm text-slate-500">{s.radicado}</span>
      </div>
      <p className="text-sm text-slate-600">{detalle}</p>
      {s.rechazo && (
        <p className="text-sm text-red-700">
          Rechazó {s.rechazo.paso === 'admin' ? 'la administración' : 'el propietario'}: {s.rechazo.motivo}
        </p>
      )}
      {children}
      {s.puedeDecidir && (
        <div className="flex flex-wrap gap-2">
          <Boton cargando={decidir.isPending && decidir.variables === true} disabled={decidir.isPending} onClick={() => decidir.mutate(true)}>
            Aprobar
          </Boton>
          <input className="campo min-w-0 sm:flex-1" aria-label="Motivo del rechazo" placeholder="Motivo del rechazo" maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          <button type="button" className="rounded-lg border border-red-700 px-4 py-2 text-red-700 disabled:opacity-50" disabled={decidir.isPending || !motivo.trim()} onClick={() => decidir.mutate(false)}>
            Rechazar
          </button>
        </div>
      )}
    </li>
  );
}
