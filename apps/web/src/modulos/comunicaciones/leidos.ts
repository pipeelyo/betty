// shortcut: lo leído se recuerda en este navegador; guardarlo en `envio` cuando importe saber quién leyó.
const clave = (usuarioId: string, copropiedadId: string) => `betty_leidos:${usuarioId}:${copropiedadId}`;

export const leidos = {
  de: (usuarioId: string, copropiedadId: string): string[] => JSON.parse(localStorage.getItem(clave(usuarioId, copropiedadId)) ?? '[]'),
  guardar: (usuarioId: string, copropiedadId: string, ids: string[]) => localStorage.setItem(clave(usuarioId, copropiedadId), JSON.stringify(ids)),
};
