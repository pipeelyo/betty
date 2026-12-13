// Trazos de 24×24; evita una librería de iconos para unos pocos dibujos.
export const ICONOS = {
  unidades: 'M4 21V5l8-2v18M12 8l8 2v11M3 21h18M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2',
  comunicados: 'M3 11v2a1 1 0 0 0 1 1h3l8 5V5l-8 5H4a1 1 0 0 0-1 1M19 9a4 4 0 0 1 0 6M7 14l1 6h3l-1-5',
  asambleas: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 6',
  permisos: 'M9 4h6v3H9zM9 5H6v16h12V5h-3M9 14l2 2 4-4',
  certificados: 'M6 3h9l4 4v7M14 3v5h5M6 3v18h6M17 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6M15 20v2l2-1 2 1v-2',
  cartera: 'M4 7h14a2 2 0 0 1 2 2v10H4a1 1 0 0 1-1-1V6a2 2 0 0 1 2-2h11v3M16 13h4',
  salir: 'M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4M15 8l4 4-4 4M19 12H9',
  recoger: 'M11 7l-5 5 5 5M18 7l-5 5 5 5',
  enviar: 'M21 3L3 10l7 3 3 7zM10 13l5-5',
  mas: 'M12 5v14M5 12h14',
};

export const Icono = ({ nombre, className = 'size-5' }: { nombre: keyof typeof ICONOS; className?: string }) => (
  <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={ICONOS[nombre]} />
  </svg>
);

export const Titulo = ({ icono, children }: { icono: keyof typeof ICONOS; children: string }) => (
  <h2 className="flex items-center gap-3 text-2xl font-bold text-slate-800">
    <Icono nombre={icono} className="size-7 text-[var(--marca,#0f766e)]" />
    {children}
  </h2>
);

export const Hoja = ({ className }: { className: string }) => (
  <svg viewBox="0 0 100 100" className={className} fill="currentColor" aria-hidden="true">
    <path d="M8 92C4 46 34 10 94 6 92 60 62 92 8 92zm8-8c20-30 40-46 58-58-24 8-46 28-58 58z" fillRule="evenodd" />
  </svg>
);
