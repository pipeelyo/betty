import { CAMPOS_PLANTILLA, type Plantilla } from '@betty/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { lazy, Suspense, useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../api/cliente';
import { Boton } from '../../ui/Boton';
import { Confirmar } from '../../ui/Confirmar';
import { Esqueleto } from '../../ui/Esqueleto';

const EditorRico = lazy(() => import('../../ui/EditorRico'));
const EJEMPLO = '<p>La administración de {{copropiedad}} certifica que {{nombre}} reside en la unidad {{unidad}}.</p><p>Se expide el {{fecha}}.</p>';

/** `editando`: la plantilla que se edita; `nueva`, una en blanco; sin ella, el formulario está cerrado. */
export function Plantillas({ copropiedadId, plantillas }: { copropiedadId: string; plantillas: Plantilla[] }) {
  const cache = useQueryClient();
  const [editando, setEditando] = useState<Plantilla | 'nueva'>();
  const [cuerpo, setCuerpo] = useState('');
  const refrescar = () => cache.invalidateQueries({ queryKey: ['plantillas', copropiedadId] });
  const abrir = (p: Plantilla | 'nueva') => {
    setEditando(p);
    setCuerpo(p === 'nueva' ? EJEMPLO : p.cuerpo);
  };
  const guardar = useMutation({
    meta: { ok: 'Plantilla guardada' },
    mutationFn: (datos: { nombre: string; cuerpo: string }) =>
      editando === 'nueva'
        ? api('/plantillas', { copropiedad: copropiedadId, cuerpo: datos })
        : api(`/plantillas/${editando!.id}`, { copropiedad: copropiedadId, metodo: 'PUT', cuerpo: datos }),
    onSuccess: () => {
      setEditando(undefined);
      return refrescar();
    },
  });
  const retirar = useMutation({
    meta: { ok: 'Plantilla retirada' },
    mutationFn: (id: string) => api(`/plantillas/${id}`, { copropiedad: copropiedadId, metodo: 'DELETE' }),
    onSettled: refrescar,
  });
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!cuerpo) return void toast.error('Escribe el texto del certificado');
    guardar.mutate({ nombre: String(new FormData(e.currentTarget).get('nombre')), cuerpo });
  };

  return (
    <div className="tarjeta space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto font-semibold">Plantillas ({plantillas.length})</h3>
        {!editando && (
          <button type="button" className="boton" onClick={() => abrir('nueva')}>
            Nueva plantilla
          </button>
        )}
      </div>
      {!editando && !plantillas.length && <p className="text-sm text-slate-600">Crea los certificados propios de tu copropiedad; los residentes podrán pedirlos.</p>}
      {!editando && (
        <ul className="divide-y divide-slate-100">
          {plantillas.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 py-2">
              <span className="mr-auto">{p.nombre}</span>
              <button type="button" className="text-sm text-[var(--marca)] underline" onClick={() => abrir(p)}>
                Editar
              </button>
              <Confirmar texto="Retirar" pregunta={`¿Retirar «${p.nombre}»?`} ocupado={retirar.isPending} alConfirmar={() => retirar.mutate(p.id)} />
            </li>
          ))}
        </ul>
      )}
      {editando && (
        <form className="space-y-3" onSubmit={enviar}>
          <label className="block">
            Nombre del certificado
            <input className="campo" name="nombre" defaultValue={editando === 'nueva' ? '' : editando.nombre} required maxLength={120} autoFocus />
          </label>
          <div>
            <p>Texto</p>
            <p className="mb-1 text-sm text-slate-600">
              Estos campos se llenan solos al emitir:{' '}
              {CAMPOS_PLANTILLA.map((c) => (
                <code key={c} className="mr-2 rounded bg-slate-100 px-1.5 py-0.5">{`{{${c}}}`}</code>
              ))}
            </p>
            <Suspense fallback={<Esqueleto />}>
              <EditorRico key={editando === 'nueva' ? 'nueva' : editando.id} inicial={editando === 'nueva' ? EJEMPLO : editando.cuerpo} alCambiar={setCuerpo} />
            </Suspense>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="rounded-lg border border-slate-300 px-4 py-2" onClick={() => setEditando(undefined)}>
              Cancelar
            </button>
            <Boton cargando={guardar.isPending}>Guardar plantilla</Boton>
          </div>
        </form>
      )}
    </div>
  );
}
