CREATE SCHEMA operacion;
CREATE SCHEMA porteria;

-- La administración crea usuarios, membresías y residencias, y las cierra (no las borra).
GRANT INSERT ON identidad.usuario, identidad.membresia TO betty_app;
GRANT UPDATE (hasta) ON identidad.membresia TO betty_app;
GRANT UPDATE (hasta, vota) ON copropiedad.residente TO betty_app;
CREATE POLICY alta ON identidad.membresia FOR INSERT WITH CHECK (copropiedad_id = plataforma.copropiedad_actual());
CREATE POLICY cierre ON identidad.membresia FOR UPDATE
  USING (copropiedad_id = plataforma.copropiedad_actual()) WITH CHECK (copropiedad_id = plataforma.copropiedad_actual());
-- Marca y reglamento. El NIT y el dominio los maneja quien licencia.
GRANT UPDATE (nombre, color, reglas) ON copropiedad.copropiedad TO betty_app;

ALTER TABLE solicitudes.solicitud DROP CONSTRAINT solicitud_tipo_check;
ALTER TABLE solicitudes.solicitud ADD CONSTRAINT solicitud_tipo_check CHECK (tipo IN
  ('mudanza','obra','mascota','salon','certificado_paz_y_salvo','certificado_estado_cuenta','certificado_residencia','reserva'));

CREATE TABLE operacion.zona_comun (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copropiedad_id uuid NOT NULL,
  nombre text NOT NULL,
  descripcion text NOT NULL DEFAULT '',
  UNIQUE (copropiedad_id, nombre),
  UNIQUE (copropiedad_id, id)
);
-- La aprobación vive en solicitudes; aquí, la franja que ocupa.
CREATE TABLE operacion.reserva (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copropiedad_id uuid NOT NULL,
  zona_id uuid NOT NULL,
  unidad_id uuid NOT NULL,
  solicitud_id uuid UNIQUE,
  fecha date NOT NULL,
  desde text NOT NULL,
  hasta text NOT NULL CHECK (hasta > desde),
  activa boolean NOT NULL DEFAULT true,   -- false: rechazada o cancelada, la franja queda libre
  cancelada boolean NOT NULL DEFAULT false,
  FOREIGN KEY (copropiedad_id, zona_id) REFERENCES operacion.zona_comun (copropiedad_id, id)
);

-- Lo mínimo necesario: se borra a los 90 días (SEG-4).
CREATE TABLE porteria.visitante (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copropiedad_id uuid NOT NULL,
  unidad_id uuid NOT NULL,
  nombre text NOT NULL,
  placa text,
  fecha date NOT NULL,
  autorizado_por uuid NOT NULL,
  ingreso timestamptz,
  salida timestamptz
);
CREATE TABLE porteria.paquete (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  copropiedad_id uuid NOT NULL,
  unidad_id uuid NOT NULL,
  descripcion text NOT NULL,
  recibido timestamptz NOT NULL DEFAULT now(),
  entregado timestamptz,
  entregado_a text
);

GRANT USAGE ON SCHEMA operacion, porteria TO betty_app;
GRANT SELECT, INSERT ON operacion.zona_comun, operacion.reserva, porteria.visitante, porteria.paquete TO betty_app;
GRANT UPDATE (solicitud_id, activa, cancelada) ON operacion.reserva TO betty_app;
GRANT UPDATE (ingreso, salida) ON porteria.visitante TO betty_app;
GRANT UPDATE (entregado, entregado_a) ON porteria.paquete TO betty_app;
GRANT DELETE ON porteria.visitante TO betty_app;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['operacion.zona_comun','operacion.reserva','porteria.visitante','porteria.paquete']
  LOOP
    EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY propia ON %s USING (copropiedad_id = plataforma.copropiedad_actual())', t);
  END LOOP;
END $$;

-- Retención: cruza copropiedades a propósito y solo borra lo vencido.
CREATE FUNCTION porteria.purgar() RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = ''
  AS $$
    DELETE FROM porteria.visitante WHERE fecha < current_date - 90;
    DELETE FROM porteria.paquete WHERE recibido < now() - interval '90 days';
  $$;
REVOKE ALL ON FUNCTION porteria.purgar() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION porteria.purgar() TO betty_app;
