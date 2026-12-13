const Barra = ({ className }: { className: string }) => <div className={`rounded-md bg-slate-200 motion-safe:animate-pulse ${className}`} />;

const Tarjeta = () => (
  <div className="tarjeta space-y-3">
    <div className="flex items-center gap-3">
      <Barra className="h-4 w-1/3" />
      <Barra className="ml-auto h-5 w-20 rounded-full" />
    </div>
    <Barra className="h-3 w-2/3" />
    <Barra className="h-3 w-1/2" />
  </div>
);

/** Silueta del contenido mientras carga: `rejilla` para unidades, lista para lo demás. */
export function Esqueleto({ filas = 3, rejilla = false }: { filas?: number; rejilla?: boolean }) {
  return (
    <div role="status" aria-label="Cargando" className={rejilla ? 'grid gap-3 sm:grid-cols-2 lg:grid-cols-3' : 'space-y-3'}>
      {Array.from({ length: filas }, (_, i) => (
        <Tarjeta key={i} />
      ))}
    </div>
  );
}

/** Silueta de toda la aplicación, antes de saber quién entró. */
export function EsqueletoPagina() {
  return (
    <div className="min-h-screen md:flex">
      <div className="hidden w-64 shrink-0 space-y-3 border-r border-slate-200 bg-white p-4 md:block">
        <Barra className="h-8 w-24" />
        <Barra className="h-9 w-full" />
        {[1, 2, 3, 4].map((i) => (
          <Barra key={i} className="h-10 w-full" />
        ))}
      </div>
      <div className="w-full max-w-5xl space-y-4 p-4 md:p-8">
        <Barra className="h-7 w-40" />
        <Esqueleto filas={6} rejilla />
      </div>
    </div>
  );
}
