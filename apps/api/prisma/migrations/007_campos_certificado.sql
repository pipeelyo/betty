-- Campos que cada copropiedad agrega a sus plantillas. Sin valor fijo, lo escribe quien pide el certificado.
CREATE TABLE documentos.campo (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copropiedad_id uuid NOT NULL,
  clave text NOT NULL CHECK (clave ~ '^[a-z0-9_]{1,40}$'),
  etiqueta text NOT NULL,
  valor text,
  UNIQUE (copropiedad_id, clave)
);
ALTER TABLE documentos.pedido ADD COLUMN datos jsonb NOT NULL DEFAULT '{}';

GRANT SELECT, INSERT, DELETE ON documentos.campo TO betty_app;
GRANT UPDATE (etiqueta, valor) ON documentos.campo TO betty_app;
ALTER TABLE documentos.campo ENABLE ROW LEVEL SECURITY;
CREATE POLICY propia ON documentos.campo USING (copropiedad_id = plataforma.copropiedad_actual());
