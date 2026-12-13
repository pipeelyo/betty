import type { ButtonHTMLAttributes } from 'react';
import { BeatLoader } from 'react-spinners';

/** Botón principal: mientras trabaja muestra puntos en vez del texto, sin cambiar de ancho. */
export function Boton({ cargando = false, className = '', disabled, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { cargando?: boolean }) {
  return (
    <button type={props.onClick ? 'button' : 'submit'} {...props} className={`boton relative ${className}`} disabled={disabled || cargando} aria-busy={cargando}>
      <span className={cargando ? 'invisible' : ''}>{children}</span>
      {cargando && (
        <span className="absolute inset-0 flex items-center justify-center whitespace-nowrap">
          <BeatLoader size={8} color="currentColor" speedMultiplier={0.8} />
        </span>
      )}
    </button>
  );
}
