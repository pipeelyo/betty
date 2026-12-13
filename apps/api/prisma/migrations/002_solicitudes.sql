CREATE SCHEMA solicitudes;

CREATE TABLE solicitudes.solicitud (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copropiedad_id uuid NOT NULL,
  unidad_id uuid NOT NULL,       -- ref copropiedad, sin llave foránea (ADR-004)
  solicitante_id uuid NOT NULL,  -- ref identidad
  requiere_propietario boolean NOT NULL,
  radicado text NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('mudanza','obra','mascota','salon')),
  estado text NOT NULL CHECK (estado IN ('espera_propietario','espera_admin','aprobado','rechazado')),
  fecha date NOT NULL,
  descripcion text NOT NULL,
  creado timestamptz NOT NULL DEFAULT now(),
  UNIQUE (copropiedad_id, radicado),
  UNIQUE (copropiedad_id, id)
);
CREATE TABLE solicitudes.decision (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copropiedad_id uuid NOT NULL,
  solicitud_id uuid NOT NULL,
  decisor_id uuid NOT NULL,
  paso text NOT NULL CHECK (paso IN ('propietario','admin')),
  aprueba boolean NOT NULL,
  motivo text,
  creado timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (copropiedad_id, solicitud_id) REFERENCES solicitudes.solicitud (copropiedad_id, id),
  CHECK (aprueba OR coalesce(btrim(motivo), '') <> '')
);

-- ADR-012: el evento se guarda en la misma transacción que el cambio. El despachador llega con comunicaciones.
CREATE TABLE plataforma.outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copropiedad_id uuid NOT NULL,
  modulo text NOT NULL,
  tipo text NOT NULL,
  datos jsonb NOT NULL,
  creado timestamptz NOT NULL DEFAULT now(),
  procesado timestamptz
);

GRANT USAGE ON SCHEMA solicitudes TO betty_app;
GRANT SELECT, INSERT ON solicitudes.solicitud, solicitudes.decision, plataforma.outbox TO betty_app;
GRANT UPDATE (estado) ON solicitudes.solicitud TO betty_app;

ALTER TABLE solicitudes.solicitud ENABLE ROW LEVEL SECURITY;
ALTER TABLE solicitudes.decision ENABLE ROW LEVEL SECURITY;
ALTER TABLE plataforma.outbox ENABLE ROW LEVEL SECURITY;
CREATE POLICY propia ON solicitudes.solicitud USING (copropiedad_id = plataforma.copropiedad_actual());
CREATE POLICY propia ON solicitudes.decision USING (copropiedad_id = plataforma.copropiedad_actual());
CREATE POLICY propia ON plataforma.outbox USING (copropiedad_id = plataforma.copropiedad_actual());
