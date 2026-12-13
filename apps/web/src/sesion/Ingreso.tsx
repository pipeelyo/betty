import type { Sesion } from '@betty/contracts';
import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api } from '../api/cliente';
import { Boton } from '../ui/Boton';

export function Ingreso({ alEntrar }: { alEntrar: (token: string) => void }) {
  const [ver, setVer] = useState(false);
  // Solo en memoria: la temporal hace falta para cambiarla y no se guarda en ningún lado.
  const [temporal, setTemporal] = useState<{ email: string; clave: string }>();
  const [noCoincide, setNoCoincide] = useState(false);
  const entrar = useMutation({
    mutationFn: (datos: { email: string; clave: string; nueva?: string }) => api<Sesion>(datos.nueva ? '/sesion/clave' : '/sesion', { cuerpo: datos }),
    onSuccess: (s, datos) => (s.token ? alEntrar(s.token) : setTemporal(datos)),
  });
  const cambiar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const nueva = String(d.get('nueva'));
    setNoCoincide(nueva !== d.get('repetida'));
    if (nueva === d.get('repetida')) entrar.mutate({ ...temporal!, nueva });
  };
  const mostrar = (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={ver} onChange={(e) => setVer(e.target.checked)} /> Mostrar contraseña
    </label>
  );
  return (
    <main className="mx-auto mt-16 max-w-sm px-4">
      <h1 className="text-3xl font-bold text-teal-800">Betty</h1>
      <p className="mb-6 text-slate-600">Tu secretaria virtual de propiedad horizontal.</p>
      {temporal ? (
        <form className="tarjeta space-y-3" onSubmit={cambiar}>
          <h2 className="text-lg font-semibold">Crea tu contraseña</h2>
          <p className="text-sm text-slate-600">Entraste con una contraseña temporal. Cámbiala por una que solo tú conozcas.</p>
          <label className="block">
            Contraseña nueva
            <input className="campo" name="nueva" type={ver ? 'text' : 'password'} autoComplete="new-password" required minLength={8} maxLength={72} />
          </label>
          <label className="block">
            Repítela
            <input className="campo" name="repetida" type={ver ? 'text' : 'password'} autoComplete="new-password" required />
          </label>
          {noCoincide && (
            <p role="alert" className="text-sm text-red-700">
              Las contraseñas no coinciden.
            </p>
          )}
          {mostrar}
          <Boton className="w-full" cargando={entrar.isPending}>
            Guardar y entrar
          </Boton>
        </form>
      ) : (
        <form
          className="tarjeta space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const d = new FormData(e.currentTarget);
            entrar.mutate({ email: String(d.get('email')), clave: String(d.get('clave')) });
          }}
        >
          <label className="block">
            Correo
            <input className="campo" name="email" type="email" autoComplete="username" required />
          </label>
          <label className="block">
            Contraseña
            <input className="campo" name="clave" type={ver ? 'text' : 'password'} autoComplete="current-password" required />
          </label>
          {mostrar}
          <Boton className="w-full" cargando={entrar.isPending}>
            Ingresar
          </Boton>
        </form>
      )}
    </main>
  );
}
