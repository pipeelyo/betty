const escapar = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Cambia cada {{campo}} por su dato. Los datos se escapan: el nombre lo escribe una persona. Un campo desconocido se deja a la vista. */
export const rellenar = (cuerpo: string, datos: Record<string, string>) =>
  cuerpo.replace(/\{\{\s*(\w+)\s*\}\}/g, (todo, campo: string) => (Object.hasOwn(datos, campo) ? escapar(datos[campo]) : todo));
