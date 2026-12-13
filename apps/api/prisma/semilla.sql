-- Datos de ejemplo, solo para la base local.
INSERT INTO identidad.usuario (id, email, nombre) VALUES
  ('00000000-0000-4000-8000-000000000001', 'admin@demo.betty', 'Ana Administradora'),
  ('00000000-0000-4000-8000-000000000002', 'maria@demo.betty', 'María Propietaria'),
  ('00000000-0000-4000-8000-000000000003', 'camilo@demo.betty', 'Camilo Arrendatario'),
  ('00000000-0000-4000-8000-000000000004', 'porteria@demo.betty', 'Portería'),
  ('00000000-0000-4000-8000-000000000005', 'pedro@demo.betty', 'Pedro Propietario');
INSERT INTO copropiedad.copropiedad (id, nombre, nit, color) VALUES
  ('10000000-0000-4000-8000-00000000000a', 'Conjunto Los Robles', '900000001', '#0f766e'),
  ('10000000-0000-4000-8000-00000000000b', 'Edificio Mirador', '900000002', '#7c3aed');
INSERT INTO identidad.membresia (copropiedad_id, usuario_id, rol) VALUES
  ('10000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-000000000001', 'admin'),
  ('10000000-0000-4000-8000-00000000000b', '00000000-0000-4000-8000-000000000001', 'admin'),
  ('10000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-000000000002', 'propietario'),
  ('10000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-000000000003', 'arrendatario'),
  ('10000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-000000000004', 'porteria'),
  ('10000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-000000000005', 'propietario');
INSERT INTO copropiedad.unidad (id, copropiedad_id, torre, apto, coeficiente) VALUES
  ('20000000-0000-4000-8000-000000000301', '10000000-0000-4000-8000-00000000000a', '1', '301', 0.5),
  ('20000000-0000-4000-8000-000000000302', '10000000-0000-4000-8000-00000000000a', '1', '302', 0.5),
  ('20000000-0000-4000-8000-000000000101', '10000000-0000-4000-8000-00000000000b', '1', '101', 1.2);
INSERT INTO copropiedad.residente (copropiedad_id, unidad_id, usuario_id, tipo, vota, desde) VALUES
  ('10000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-000000000302', '00000000-0000-4000-8000-000000000002', 'propietario', true, '2020-01-01'),
  ('10000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-000000000302', '00000000-0000-4000-8000-000000000003', 'arrendatario', false, '2020-01-01'),
  ('10000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-000000000301', '00000000-0000-4000-8000-000000000005', 'propietario', true, '2020-01-01');
INSERT INTO solicitudes.solicitud (copropiedad_id, unidad_id, solicitante_id, requiere_propietario, radicado, tipo, estado, fecha, descripcion) VALUES
  ('10000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-000000000302', '00000000-0000-4000-8000-000000000003', true, 'P-EJEMPLO1', 'mudanza', 'espera_propietario', current_date + 7, 'Mudanza de salida, camión pequeño');
INSERT INTO finanzas.movimiento (copropiedad_id, unidad_id, tipo, concepto, valor, vence) VALUES
  ('10000000-0000-4000-8000-00000000000a', '20000000-0000-4000-8000-000000000302', 'cargo', 'Administración del mes', 350000, current_date);
INSERT INTO operacion.zona_comun (copropiedad_id, nombre, descripcion) VALUES
  ('10000000-0000-4000-8000-00000000000a', 'Salón social', 'Capacidad 40 personas'),
  ('10000000-0000-4000-8000-00000000000a', 'Zona BBQ', 'Junto a la portería');
