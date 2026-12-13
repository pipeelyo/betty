import type { Sesion } from '@betty/contracts';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '../api/cliente';

export function Ingreso({ alEntrar }: { alEntrar: (token: string) => void }) {
  const [ver, setVer] = useState(false);
  const entrar = useMutation({
    mutationFn: (datos: FormData) => api<Sesion>('/sesion', { cuerpo: Object.fromEntries(datos) }),
    onSuccess: (s) => alEntrar(s.token),
  });
  return (
    <main className="mx-auto mt-16 max-w-sm px-4">
      <h1 className="text-3xl font-bold text-teal-800">Betty</h1>
      <p className="mb-6 text-slate-600">Tu secretaria virtual de propiedad horizontal.</p>
      <form className="tarjeta space-y-3" action={(d) => entrar.mutate(d)}>
        <label className="block">
          Correo
          <input className="campo" name="email" type="email" autoComplete="username" required />
        </label>
        <label className="block">
          Contraseña
          <input className="campo" name="clave" type={ver ? 'text' : 'password'} autoComplete="current-password" required />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={ver} onChange={(e) => setVer(e.target.checked)} /> Mostrar contraseña
        </label>
        {entrar.error && (
          <p role="alert" className="text-sm text-red-700">
            {entrar.error.message}
          </p>
        )}
        <button className="boton w-full" disabled={entrar.isPending}>
          Ingresar
        </button>
      </form>
    </main>
  );
}
