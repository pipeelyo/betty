import DOMPurify from 'dompurify';

const PERMITIDO = { ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'span', 'ul', 'ol', 'li', 'h3', 'h4', 'a'], ALLOWED_ATTR: ['href', 'style'] };

/** HTML escrito por un usuario: se limpia antes de pintarlo. Lo anterior al editor era texto plano. */
export function TextoRico({ valor }: { valor: string }) {
  if (!valor.startsWith('<')) return <p className="whitespace-pre-line">{valor}</p>;
  return <div className="texto-rico" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(valor, PERMITIDO) }} />;
}
