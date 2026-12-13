CREATE SCHEMA comunicaciones;
CREATE SCHEMA gobierno;

CREATE TABLE comunicaciones.comunicado (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copropiedad_id uuid NOT NULL,
  autor_id uuid NOT NULL,
  titulo text NOT NULL,
  cuerpo text NOT NULL,
  segmento text NOT NULL CHECK (segmento IN ('todos','propietarios','arrendatarios','torre')),
  torre text,
  creado timestamptz NOT NULL DEFAULT now(),
  UNIQUE (copropiedad_id, id)
);
-- Los destinatarios se fijan al publicar.
CREATE TABLE comunicaciones.envio (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copropiedad_id uuid NOT NULL,
  comunicado_id uuid NOT NULL,
  usuario_id uuid NOT NULL,
  canal text NOT NULL DEFAULT 'app',
  UNIQUE (comunicado_id, usuario_id, canal),
  FOREIGN KEY (copropiedad_id, comunicado_id) REFERENCES comunicaciones.comunicado (copropiedad_id, id)
);

CREATE TABLE gobierno.asamblea (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copropiedad_id uuid NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('ordinaria','extraordinaria')),
  titulo text NOT NULL,
  fecha date NOT NULL,
  lugar text NOT NULL,
  orden_dia text NOT NULL,
  estado text NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador','convocada','abierta','cerrada')),
  -- Se fijan al abrir: un cambio posterior de unidades o reglamento no altera esta asamblea.
  coeficiente_total numeric(12,4),
  quorum_minimo numeric(5,4),
  calificada numeric(5,4),
  creado timestamptz NOT NULL DEFAULT now(),
  UNIQUE (copropiedad_id, id)
);
CREATE TABLE gobierno.poder (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copropiedad_id uuid NOT NULL,
  asamblea_id uuid NOT NULL,
  unidad_id uuid NOT NULL,
  apoderado_id uuid NOT NULL,
  apoderado_nombre text NOT NULL,
  otorgado_por uuid NOT NULL,
  creado timestamptz NOT NULL DEFAULT now(),
  UNIQUE (asamblea_id, unidad_id),
  FOREIGN KEY (copropiedad_id, asamblea_id) REFERENCES gobierno.asamblea (copropiedad_id, id)
);
CREATE TABLE gobierno.asistencia (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copropiedad_id uuid NOT NULL,
  asamblea_id uuid NOT NULL,
  unidad_id uuid NOT NULL,
  coeficiente numeric(7,4) NOT NULL,
  forma text NOT NULL CHECK (forma IN ('presente','poder')),
  registrada_por uuid NOT NULL,
  creado timestamptz NOT NULL DEFAULT now(),
  UNIQUE (asamblea_id, unidad_id),
  FOREIGN KEY (copropiedad_id, asamblea_id) REFERENCES gobierno.asamblea (copropiedad_id, id)
);
CREATE TABLE gobierno.votacion (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copropiedad_id uuid NOT NULL,
  asamblea_id uuid NOT NULL,
  pregunta text NOT NULL,
  opciones text[] NOT NULL,
  mayoria text NOT NULL CHECK (mayoria IN ('simple','calificada')),
  estado text NOT NULL DEFAULT 'abierta' CHECK (estado IN ('abierta','cerrada')),
  base_presente numeric(12,4), -- coeficientes presentes al cerrar
  creado timestamptz NOT NULL DEFAULT now(),
  UNIQUE (copropiedad_id, id),
  FOREIGN KEY (copropiedad_id, asamblea_id) REFERENCES gobierno.asamblea (copropiedad_id, id)
);
-- Un voto por unidad y sin cambios (DES-1, SEG-3): solo se agrega.
CREATE TABLE gobierno.voto (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copropiedad_id uuid NOT NULL,
  votacion_id uuid NOT NULL,
  unidad_id uuid NOT NULL,
  opcion int NOT NULL,
  coeficiente numeric(7,4) NOT NULL,
  usuario_id uuid NOT NULL,
  creado timestamptz NOT NULL DEFAULT now(),
  UNIQUE (votacion_id, unidad_id),
  FOREIGN KEY (copropiedad_id, votacion_id) REFERENCES gobierno.votacion (copropiedad_id, id)
);

GRANT USAGE ON SCHEMA comunicaciones, gobierno TO betty_app;
GRANT SELECT, INSERT ON comunicaciones.comunicado, comunicaciones.envio,
  gobierno.asamblea, gobierno.poder, gobierno.asistencia, gobierno.votacion, gobierno.voto TO betty_app;
GRANT UPDATE (estado, coeficiente_total, quorum_minimo, calificada) ON gobierno.asamblea TO betty_app;
GRANT UPDATE (estado, base_presente) ON gobierno.votacion TO betty_app;
GRANT DELETE ON gobierno.poder TO betty_app;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['comunicaciones.comunicado','comunicaciones.envio','gobierno.asamblea','gobierno.poder','gobierno.asistencia','gobierno.votacion','gobierno.voto']
  LOOP
    EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY propia ON %s USING (copropiedad_id = plataforma.copropiedad_actual())', t);
  END LOOP;
END $$;
