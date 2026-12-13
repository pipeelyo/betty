-- ADR-004: un esquema por módulo. ADR-011: el RLS usa la copropiedad y el usuario de la transacción.
CREATE ROLE betty_app NOLOGIN NOBYPASSRLS;
CREATE SCHEMA identidad;
CREATE SCHEMA copropiedad;
CREATE SCHEMA plataforma;

CREATE FUNCTION plataforma.copropiedad_actual() RETURNS uuid LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.copropiedad_id', true), '')::uuid $$;
CREATE FUNCTION plataforma.usuario_actual() RETURNS uuid LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.usuario_id', true), '')::uuid $$;

CREATE TABLE identidad.usuario (
  id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE,
  nombre text NOT NULL,
  activo boolean NOT NULL DEFAULT true
);
CREATE TABLE identidad.membresia (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copropiedad_id uuid NOT NULL,
  usuario_id uuid NOT NULL REFERENCES identidad.usuario,
  rol text NOT NULL CHECK (rol IN ('admin','consejo','revisor','contador','comite','propietario','arrendatario','porteria')),
  desde date NOT NULL DEFAULT (now() AT TIME ZONE 'America/Bogota')::date,
  hasta date
);
CREATE INDEX ON identidad.membresia (usuario_id);

CREATE TABLE copropiedad.copropiedad (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre text NOT NULL,
  nit text NOT NULL UNIQUE,
  color text NOT NULL DEFAULT '#0f766e',
  dominio text UNIQUE,
  reglas jsonb NOT NULL DEFAULT '{}'
);
CREATE TABLE copropiedad.unidad (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copropiedad_id uuid NOT NULL REFERENCES copropiedad.copropiedad,
  torre text NOT NULL,
  apto text NOT NULL,
  coeficiente numeric(7,4) NOT NULL CHECK (coeficiente > 0),
  UNIQUE (copropiedad_id, torre, apto),
  UNIQUE (copropiedad_id, id)
);
CREATE TABLE copropiedad.residente (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copropiedad_id uuid NOT NULL,
  unidad_id uuid NOT NULL,
  usuario_id uuid NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('propietario','arrendatario')),
  vota boolean NOT NULL DEFAULT false,
  desde date NOT NULL DEFAULT (now() AT TIME ZONE 'America/Bogota')::date,
  hasta date,
  FOREIGN KEY (copropiedad_id, unidad_id) REFERENCES copropiedad.unidad (copropiedad_id, id)
);

CREATE TABLE plataforma.auditoria (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copropiedad_id uuid NOT NULL,
  usuario_id uuid NOT NULL,
  accion text NOT NULL,
  entidad text NOT NULL,
  creado timestamptz NOT NULL DEFAULT now()
);

GRANT USAGE ON SCHEMA identidad, copropiedad, plataforma TO betty_app;
GRANT SELECT ON identidad.usuario, identidad.membresia, copropiedad.copropiedad TO betty_app;
GRANT SELECT, INSERT ON copropiedad.unidad, copropiedad.residente TO betty_app;
-- La auditoría solo se agrega (ADR-010).
GRANT SELECT, INSERT ON plataforma.auditoria TO betty_app;

ALTER TABLE identidad.membresia ENABLE ROW LEVEL SECURITY;
ALTER TABLE copropiedad.copropiedad ENABLE ROW LEVEL SECURITY;
ALTER TABLE copropiedad.unidad ENABLE ROW LEVEL SECURITY;
ALTER TABLE copropiedad.residente ENABLE ROW LEVEL SECURITY;
ALTER TABLE plataforma.auditoria ENABLE ROW LEVEL SECURITY;

CREATE POLICY propia ON identidad.membresia FOR SELECT
  USING (copropiedad_id = plataforma.copropiedad_actual() OR usuario_id = plataforma.usuario_actual());
CREATE POLICY propia ON copropiedad.copropiedad USING (id = plataforma.copropiedad_actual());
CREATE POLICY propia ON copropiedad.unidad USING (copropiedad_id = plataforma.copropiedad_actual());
CREATE POLICY propia ON copropiedad.residente USING (copropiedad_id = plataforma.copropiedad_actual());
CREATE POLICY propia ON plataforma.auditoria USING (copropiedad_id = plataforma.copropiedad_actual());
