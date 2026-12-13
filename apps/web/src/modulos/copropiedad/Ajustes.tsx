import { contrasteConBlanco, type Ajustes as Datos, type MiCopropiedad } from '@betty/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../../api/cliente';
import { Boton } from '../../ui/Boton';
import { ErrorAmistoso } from '../../ui/ErrorAmistoso';
import { Esqueleto } from '../../ui/Esqueleto';
import { Titulo } from '../../ui/Icono';

const REGLAS = [
  ['quorumMinimo', 'Quórum: más de este % de coeficientes', 1, 100],
  ['calificada', 'Mayoría calificada (% del total)', 50, 100],
  ['maxPoderes', 'Poderes por apoderado', 0, 100],
  ['diasConvocatoria', 'Días de anticipación para convocar', 0, 60],
] as const;

export function Ajustes({ copropiedad }: { copropiedad: MiCopropiedad }) {
  const datos = useQuery({ queryKey: ['ajustes', copropiedad.id], queryFn: () => api<Datos>('/copropiedad', { copropiedad: copropiedad.id }) });
  return (
    <section className="space-y-4">
      <Titulo icono="ajustes">Ajustes</Titulo>
      {datos.isLoading && <Esqueleto />}
      {datos.error && !datos.data && <ErrorAmistoso error={datos.error} reintentar={datos.refetch} />}
      {datos.data && <Formulario inicial={datos.data} id={copropiedad.id} />}
    </section>
  );
}

function Formulario({ inicial, id }: { inicial: Datos; id: string }) {
  const cache = useQueryClient();
  const [color, setColor] = useState(inicial.color);
  const legible = contrasteConBlanco(color) >= 4.5;
  const guardar = useMutation({
    meta: { ok: 'Ajustes guardados' },
    mutationFn: (cuerpo: object) => api('/copropiedad', { copropiedad: id, metodo: 'PUT', cuerpo }),
    onSuccess: () => cache.invalidateQueries(),
  });
  return (
    <form
      className="tarjeta grid gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        guardar.mutate({ nombre: d.get('nombre'), color, ...Object.fromEntries(REGLAS.map(([campo]) => [campo, Number(d.get(campo))])) });
      }}
    >
      <h3 className="font-semibold sm:col-span-2">Marca</h3>
      <label>
        Nombre de la copropiedad
        <input className="campo" name="nombre" defaultValue={inicial.nombre} required maxLength={120} />
      </label>
      <label>
        Color
        <span className="flex items-center gap-3">
          <input type="color" className="h-10 w-16 rounded-lg border border-slate-300 bg-white p-1" value={color} onChange={(e) => setColor(e.target.value)} />
          <span className="rounded-lg px-4 py-2 text-sm font-medium text-white" style={{ background: color }}>
            Así se verá
          </span>
        </span>
        {!legible && (
          <span role="alert" className="text-sm text-red-700">
            Muy claro: el texto blanco no se leería.
          </span>
        )}
      </label>
      <h3 className="font-semibold sm:col-span-2">Reglamento de asambleas</h3>
      {REGLAS.map(([campo, etiqueta, min, max]) => (
        <label key={campo}>
          {etiqueta}
          <input className="campo" type="number" name={campo} min={min} max={max} step="1" defaultValue={inicial[campo]} required />
        </label>
      ))}
      <Boton className="sm:col-start-2" cargando={guardar.isPending} disabled={!legible}>
        Guardar cambios
      </Boton>
    </form>
  );
}
