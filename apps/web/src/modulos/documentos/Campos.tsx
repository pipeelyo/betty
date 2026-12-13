import type { Campo } from '@betty/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type KeyboardEvent } from 'react';
import { api } from '../../api/cliente';
import { Boton } from '../../ui/Boton';
import { Confirmar } from '../../ui/Confirmar';

const FICHA = 'rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-sm hover:border-[var(--marca)]';

/** Botones que escriben cada campo en el texto, y los campos propios de la copropiedad. */
export function Campos({ copropiedadId, fijos, insertar }: { copropiedadId: string; fijos: readonly string[]; insertar: (clave: string) => void }) {
  const cache = useQueryClient();
  const campos = useQuery({ queryKey: ['campos', copropiedadId], queryFn: () => api<Campo[]>('/campos', { copropiedad: copropiedadId }) });
  const [creando, setCreando] = useState(false);
  const [etiqueta, setEtiqueta] = useState('');
  const [valor, setValor] = useState('');
  const refrescar = () => Promise.all([cache.invalidateQueries({ queryKey: ['campos', copropiedadId] }), cache.invalidateQueries({ queryKey: ['plantillas', copropiedadId] })]);
  const crear = useMutation({
    meta: { ok: 'Campo agregado al texto' },
    mutationFn: () => api<Campo>('/campos', { copropiedad: copropiedadId, cuerpo: { etiqueta, valor } }),
    onSuccess: (c) => {
      insertar(c.clave);
      setCreando(false);
      setEtiqueta('');
      setValor('');
      return refrescar();
    },
  });
  // Enter en estos campos crea el campo, no envía la plantilla.
  const conEnter = (e: KeyboardEvent) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (etiqueta.trim()) crear.mutate();
  };
  const quitar = useMutation({
    meta: { ok: 'Campo quitado' },
    mutationFn: (clave: string) => api(`/campos/${clave}`, { copropiedad: copropiedadId, metodo: 'DELETE' }),
    onSettled: refrescar,
  });

  return (
    <div className="mb-2 space-y-2">
      <p className="text-sm text-slate-600">Pulsa un campo para ponerlo donde esté el cursor. Se llena solo al emitir.</p>
      <div className="flex flex-wrap gap-2">
        {fijos.map((c) => (
          <button key={c} type="button" className={FICHA} onClick={() => insertar(c)}>
            + {c}
          </button>
        ))}
        {campos.data?.map((c) => (
          <button key={c.clave} type="button" className={FICHA} title={c.valor ?? 'Lo escribe quien pide el certificado'} onClick={() => insertar(c.clave)}>
            + {c.etiqueta}
          </button>
        ))}
        <button type="button" className="rounded-lg border border-dashed border-[var(--marca)] px-2.5 py-1 text-sm text-[var(--marca)]" aria-expanded={creando} onClick={() => setCreando(!creando)}>
          Crear campo
        </button>
      </div>
      {creando && (
        <div className="space-y-2 rounded-lg border border-slate-200 p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <label>
              Nombre del campo
              <input className="campo" onKeyDown={conEnter} value={etiqueta} onChange={(e) => setEtiqueta(e.target.value)} maxLength={40} placeholder="Número de documento" />
            </label>
            <label>
              Valor fijo (opcional)
              <input className="campo" onKeyDown={conEnter} value={valor} onChange={(e) => setValor(e.target.value)} maxLength={200} placeholder="Ej.: el NIT" />
            </label>
          </div>
          <p className="text-sm text-slate-600">{valor ? 'Saldrá este mismo valor en todos los certificados.' : 'Sin valor fijo, lo escribe el residente al pedir el certificado.'}</p>
          <Boton type="button" cargando={crear.isPending} disabled={!etiqueta.trim()} onClick={() => crear.mutate()}>
            Crear e insertar
          </Boton>
        </div>
      )}
      {!!campos.data?.length && (
        <details className="text-sm">
          <summary className="cursor-pointer text-slate-600">Campos propios ({campos.data.length})</summary>
          <ul className="divide-y divide-slate-100">
            {campos.data.map((c) => (
              <li key={c.clave} className="flex flex-wrap items-center gap-2 py-1.5">
                <span className="mr-auto">
                  {c.etiqueta} <span className="text-slate-500">· {c.valor ?? 'lo escribe el residente'}</span>
                </span>
                <Confirmar texto="Quitar" pregunta={`¿Quitar «${c.etiqueta}»? Las plantillas que lo usan lo mostrarán sin llenar.`} ocupado={quitar.isPending} alConfirmar={() => quitar.mutate(c.clave)} />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
