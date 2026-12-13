CREATE SCHEMA finanzas;
CREATE SCHEMA documentos;

ALTER TABLE copropiedad.unidad ADD COLUMN arrendatario_paga boolean NOT NULL DEFAULT false;
GRANT UPDATE (arrendatario_paga) ON copropiedad.unidad TO betty_app;

ALTER TABLE solicitudes.solicitud DROP CONSTRAINT solicitud_tipo_check;
ALTER TABLE solicitudes.solicitud ADD CONSTRAINT solicitud_tipo_check CHECK (tipo IN
  ('mudanza','obra','mascota','salon','certificado_paz_y_salvo','certificado_estado_cuenta','certificado_residencia'));

-- ADR-014: libro que solo agrega. Dinero en pesos enteros.
CREATE TABLE finanzas.movimiento (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copropiedad_id uuid NOT NULL,
  unidad_id uuid NOT NULL,  -- ref copropiedad
  tipo text NOT NULL CHECK (tipo IN ('cargo','interes','abono')),
  concepto text NOT NULL,
  valor bigint NOT NULL CHECK (valor > 0),
  vence date NOT NULL,
  creado timestamptz NOT NULL DEFAULT now(),
  UNIQUE (copropiedad_id, id)
);
CREATE INDEX ON finanzas.movimiento (copropiedad_id, unidad_id);
CREATE TABLE finanzas.aplicacion (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copropiedad_id uuid NOT NULL,
  abono_id uuid NOT NULL,
  cargo_id uuid NOT NULL,
  valor bigint NOT NULL CHECK (valor > 0),
  FOREIGN KEY (copropiedad_id, abono_id) REFERENCES finanzas.movimiento (copropiedad_id, id),
  FOREIGN KEY (copropiedad_id, cargo_id) REFERENCES finanzas.movimiento (copropiedad_id, id)
);
CREATE TABLE finanzas.recibo (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copropiedad_id uuid NOT NULL,
  abono_id uuid NOT NULL,
  numero int NOT NULL,
  medio text NOT NULL,
  referencia text,
  UNIQUE (copropiedad_id, numero),
  UNIQUE (copropiedad_id, referencia),
  FOREIGN KEY (copropiedad_id, abono_id) REFERENCES finanzas.movimiento (copropiedad_id, id)
);

CREATE TABLE documentos.documento (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copropiedad_id uuid NOT NULL,
  unidad_id uuid NOT NULL,
  solicitud_id uuid NOT NULL UNIQUE,
  tipo text NOT NULL CHECK (tipo IN ('paz_y_salvo','estado_cuenta','residencia')),
  codigo text NOT NULL UNIQUE,
  nombre text NOT NULL,
  saldo bigint,
  emitido timestamptz NOT NULL DEFAULT now()
);

GRANT USAGE ON SCHEMA finanzas, documentos TO betty_app;
GRANT SELECT, INSERT ON finanzas.movimiento, finanzas.aplicacion, finanzas.recibo, documentos.documento TO betty_app;

ALTER TABLE finanzas.movimiento ENABLE ROW LEVEL SECURITY;
ALTER TABLE finanzas.aplicacion ENABLE ROW LEVEL SECURITY;
ALTER TABLE finanzas.recibo ENABLE ROW LEVEL SECURITY;
ALTER TABLE documentos.documento ENABLE ROW LEVEL SECURITY;
CREATE POLICY propia ON finanzas.movimiento USING (copropiedad_id = plataforma.copropiedad_actual());
CREATE POLICY propia ON finanzas.aplicacion USING (copropiedad_id = plataforma.copropiedad_actual());
CREATE POLICY propia ON finanzas.recibo USING (copropiedad_id = plataforma.copropiedad_actual());
CREATE POLICY propia ON documentos.documento USING (copropiedad_id = plataforma.copropiedad_actual());

-- Única lectura sin copropiedad activa: verificar un código. No devuelve nombre ni saldo (INT-3).
CREATE FUNCTION documentos.verificar(p_codigo text)
  RETURNS TABLE (copropiedad_id uuid, unidad_id uuid, tipo text, emitido timestamptz)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
  AS $$ SELECT d.copropiedad_id, d.unidad_id, d.tipo, d.emitido FROM documentos.documento d WHERE d.codigo = upper(p_codigo) $$;
REVOKE ALL ON FUNCTION documentos.verificar(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION documentos.verificar(text) TO betty_app;
