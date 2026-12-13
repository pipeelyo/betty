import { useState } from 'react';

/** Acción que se confirma en la misma pantalla: `confirm()` no abre en todos los navegadores embebidos. */
export function Confirmar({ texto, pregunta, ocupado, alConfirmar }: { texto: string; pregunta: string; ocupado?: boolean; alConfirmar: () => void }) {
  const [abierta, setAbierta] = useState(false);
  if (!abierta)
    return (
      <button type="button" className="text-sm text-red-700 underline disabled:opacity-50" disabled={ocupado} onClick={() => setAbierta(true)}>
        {texto}
      </button>
    );
  return (
    <div role="alertdialog" aria-label={pregunta} className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-medium">{pregunta}</span>
      <button
        type="button"
        className="rounded-lg bg-red-700 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
        disabled={ocupado}
        onClick={() => {
          setAbierta(false);
          alConfirmar();
        }}
      >
        Sí, {texto.toLowerCase()}
      </button>
      <button type="button" autoFocus className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" onClick={() => setAbierta(false)}>
        No
      </button>
    </div>
  );
}
