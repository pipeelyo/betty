ALTER TABLE solicitudes.solicitud DROP CONSTRAINT solicitud_tipo_check;
ALTER TABLE solicitudes.solicitud ADD CONSTRAINT solicitud_tipo_check CHECK (tipo IN
  ('mudanza','obra','mascota','salon','certificado_paz_y_salvo','certificado_estado_cuenta','certificado_residencia','certificado_plantilla','reserva'));

CREATE TABLE documentos.plantilla (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copropiedad_id uuid NOT NULL,
  nombre text NOT NULL,
  cuerpo text NOT NULL,            -- HTML con campos como {{nombre}}
  activa boolean NOT NULL DEFAULT true,
  UNIQUE (copropiedad_id, id)
);
-- Qué plantilla pidió cada solicitud.
CREATE TABLE documentos.pedido (
  solicitud_id uuid PRIMARY KEY,
  copropiedad_id uuid NOT NULL,
  plantilla_id uuid NOT NULL,
  FOREIGN KEY (copropiedad_id, plantilla_id) REFERENCES documentos.plantilla (copropiedad_id, id)
);
-- El texto queda como se emitió: editar la plantilla no cambia lo ya entregado.
ALTER TABLE documentos.documento ADD COLUMN titulo text, ADD COLUMN cuerpo text;
ALTER TABLE documentos.documento DROP CONSTRAINT documento_tipo_check;
ALTER TABLE documentos.documento ADD CONSTRAINT documento_tipo_check CHECK (tipo IN ('paz_y_salvo','estado_cuenta','residencia','plantilla'));

GRANT SELECT, INSERT ON documentos.plantilla, documentos.pedido TO betty_app;
GRANT UPDATE (nombre, cuerpo, activa) ON documentos.plantilla TO betty_app;
ALTER TABLE documentos.plantilla ENABLE ROW LEVEL SECURITY;
ALTER TABLE documentos.pedido ENABLE ROW LEVEL SECURITY;
CREATE POLICY propia ON documentos.plantilla USING (copropiedad_id = plataforma.copropiedad_actual());
CREATE POLICY propia ON documentos.pedido USING (copropiedad_id = plataforma.copropiedad_actual());

-- La verificación pública dice además de qué es un certificado de plantilla.
DROP FUNCTION documentos.verificar(text);
CREATE FUNCTION documentos.verificar(p_codigo text)
  RETURNS TABLE (copropiedad_id uuid, unidad_id uuid, tipo text, titulo text, emitido timestamptz)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
  AS $$ SELECT d.copropiedad_id, d.unidad_id, d.tipo, d.titulo, d.emitido FROM documentos.documento d WHERE d.codigo = upper(p_codigo) $$;
REVOKE ALL ON FUNCTION documentos.verificar(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION documentos.verificar(text) TO betty_app;
