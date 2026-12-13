import { ROLES_CREABLES, type MiCopropiedad, type Rol, type Unidad, type Usuario, type UsuarioCreado } from '@betty/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../api/cliente';
import { NOMBRES_ROL } from '../../sesion/roles';
import { Boton } from '../../ui/Boton';
import { Confirmar } from '../../ui/Confirmar';
import { ErrorAmistoso } from '../../ui/ErrorAmistoso';
import { Esqueleto } from '../../ui/Esqueleto';
import { Titulo } from '../../ui/Icono';

export function Residentes({ copropiedad }: { copropiedad: MiCopropiedad }) {
  const cache = useQueryClient();
  const id = copropiedad.id;
  const [rol, setRol] = useState<Rol>('propietario');
  const conUnidad = rol === 'propietario' || rol === 'arrendatario';
  const lista = useQuery({ queryKey: ['usuarios', id], queryFn: () => api<Usuario[]>('/usuarios', { copropiedad: id }) });
  const unidades = useQuery({ queryKey: ['unidades', id], queryFn: () => api<Unidad[]>('/unidades', { copropiedad: id }) });
  const refrescar = () => cache.invalidateQueries({ queryKey: ['usuarios', id] });
  const [nueva, setNueva] = useState<UsuarioCreado & { email: string }>();
  const crear = useMutation({
    meta: { ok: 'Persona agregada' },
    mutationFn: (cuerpo: { email: string; [campo: string]: unknown }) => api<UsuarioCreado>('/usuarios', { copropiedad: id, cuerpo }),
    onSuccess: (r, { email }) => {
      setNueva({ ...r, email });
      return refrescar();
    },
  });
  const retirar = useMutation({
    meta: { ok: 'Acceso retirado' },
    mutationFn: (u: Usuario) => api('/usuarios/retiro', { copropiedad: id, cuerpo: { usuarioId: u.usuarioId, rol: u.rol } }),
    onSettled: refrescar,
  });

  return (
    <section className="space-y-4">
      <Titulo icono="residentes">Residentes</Titulo>
      <form
        className="tarjeta grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          const formulario = e.currentTarget;
          const d = new FormData(formulario);
          crear.mutate(
            { nombre: d.get('nombre'), email: String(d.get('email')), rol, ...(conUnidad ? { unidadId: d.get('unidadId') } : {}), ...(d.get('clave') ? { clave: String(d.get('clave')) } : {}), vota: d.has('vota') },
            { onSuccess: () => formulario.reset() },
          );
        }}
      >
        <label>
          Nombre
          <input className="campo" name="nombre" required maxLength={120} />
        </label>
        <label>
          Correo
          <input className="campo" name="email" type="email" required />
        </label>
        <label>
          Perfil
          <select className="campo" value={rol} onChange={(e) => setRol(e.target.value as Rol)}>
            {ROLES_CREABLES.map((r) => (
              <option key={r} value={r}>
                {NOMBRES_ROL[r]}
              </option>
            ))}
          </select>
        </label>
        {conUnidad && (
          <label>
            Unidad
            <select className="campo" name="unidadId" required>
              {unidades.data?.map((u) => (
                <option key={u.id} value={u.id}>
                  Torre {u.torre} · {u.apto}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Contraseña temporal
          <input className="campo" name="clave" minLength={8} maxLength={72} autoComplete="off" placeholder="Vacía: se genera una" />
        </label>
        {rol === 'propietario' && (
          <label className="flex items-center gap-2">
            <input type="checkbox" name="vota" /> Vota en asambleas por la unidad
          </label>
        )}
        <Boton className="sm:col-start-2" cargando={crear.isPending}>
          Agregar persona
        </Boton>
      </form>

      {nueva && (nueva.claveTemporal || nueva.cuentaExistente) && (
        <div role="status" className="tarjeta space-y-2 border-amber-300 bg-amber-50">
          {nueva.claveTemporal ? (
            <>
              <p className="font-semibold">Contraseña temporal de {nueva.email}</p>
              <p className="flex flex-wrap items-center gap-3">
                <code className="rounded-lg bg-white px-3 py-2 text-lg select-all">{nueva.claveTemporal}</code>
                <button type="button" className="text-sm underline" onClick={() =>
                    navigator.clipboard.writeText(nueva.claveTemporal!).then(
                      () => toast.success('Contraseña copiada'),
                      () => toast.error('No se pudo copiar; selecciónala y cópiala a mano'),
                    )
                  }>
                  Copiar
                </button>
              </p>
              <p className="text-sm text-slate-600">Entrégasela ahora: no se volverá a mostrar. En su primer ingreso tendrá que cambiarla.</p>
            </>
          ) : (
            <p>
              {nueva.email} ya tenía cuenta: entra con su contraseña de siempre.
            </p>
          )}
          <button type="button" className="text-sm underline" onClick={() => setNueva(undefined)}>
            Listo, cerrar
          </button>
        </div>
      )}
      {lista.isLoading && <Esqueleto />}
      {lista.error && !lista.data && <ErrorAmistoso error={lista.error} reintentar={lista.refetch} />}
      <ul className="space-y-3">
        {lista.data?.map((u) => (
          <li key={`${u.usuarioId}/${u.rol}`} className="tarjeta flex flex-wrap items-center gap-3">
            <div className="mr-auto min-w-0">
              <p className="font-medium">
                {u.nombre} <span className="rounded-full bg-slate-100 px-2 py-0.5 text-sm font-normal text-slate-700">{NOMBRES_ROL[u.rol]}</span>
              </p>
              <p className="truncate text-sm text-slate-600">
                {u.email}
                {u.unidades.map((x) => ` · ${x.unidad}${x.vota ? ' (vota)' : ''}`)}
              </p>
            </div>
            {u.rol !== 'admin' && (
              <Confirmar texto="Retirar" pregunta={`¿Retirar a ${u.nombre} como ${NOMBRES_ROL[u.rol].toLowerCase()}?`} ocupado={retirar.isPending} alConfirmar={() => retirar.mutate(u)} />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
