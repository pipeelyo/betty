# Revisión de la arquitectura de Betty (v0.2)

Revisé el documento de arquitectura, los 10 ADR y las reglas de la demo. No toqué código ni diagramas.

## Veredicto

1. La dirección es buena: un monolito modular con fronteras claras es lo correcto para una persona sin clientes, y el documento está bien trazado (escenarios → tácticas → vistas → ADR).
2. **El problema de fondo es el alcance funcional.** Los módulos salieron de la demo y no del oficio de administrar propiedad horizontal. Faltan funciones centrales, como presupuesto y gastos, actas, quórum, PQRS, proveedores y multas. Tampoco se cita la Ley 675 de 2001, que es la ley del sector.
3. **Hay un error de modelo que conviene corregir ya:** un usuario pertenece a una sola copropiedad y tiene un solo rol. Un administrador profesional maneja varias copropiedades, y una persona puede ser propietaria en un conjunto y arrendataria en otro.
4. La arquitectura es más ceremoniosa de lo que el equipo puede sostener: ocho módulos, tres capas en todos, outbox por módulo, un procesador de cola y RLS sobre Prisma, para una sola persona.
5. **Antes de desarrollar** hay que hacer cuatro cosas: definir el alcance con casos de uso y permisos, cambiar el modelo de identidad a membresías, decidir cómo se procesan los eventos en el despliegue elegido y simplificar el modelo de cartera a un libro de movimientos.

---

## Hallazgos que hay que corregir antes de desarrollar

### 1. El alcance no refleja el trabajo real del administrador · Grave
- **Qué pasa:** se cubren permisos, certificados, pagos, votaciones, reservas, portería y comunicados. Falta la mitad del trabajo (ver el catálogo al final).
- **Dónde:** en «Contexto», en los módulos y en el modelo de datos.
- **Por qué importa:** los módulos se definen por actores y motivos de cambio. Si el alcance cambia después, cambian las fronteras, y eso es lo más caro de mover. Además, lo que paga una copropiedad es el cumplimiento legal y contable, no solo los permisos.
- **Qué cambiaría:** levantar los casos de uso por rol a partir del catálogo, con la Ley 675 como referencia, y rediseñar los módulos con esa lista (ver hallazgo 4).

### 2. Identidad: un usuario, una copropiedad y un rol · Grave
- **Qué pasa:** `usuario` tiene `copropiedad_id` y `rol`. El ADR-006 toma la copropiedad «del usuario autenticado».
- **Casos que no caben:** un administrador o contador que atiende 10 conjuntos (es el cliente natural de una licencia); una persona dueña del 302 que también arrienda en otro conjunto; dos copropietarios de la misma unidad; un miembro del consejo que además es propietario.
- **Por qué importa:** si se cambia después, toca el aislamiento, los guards, el RLS y todas las pruebas.
- **Qué cambiaría:**
  - `usuario` queda global, sin copropiedad ni rol.
  - Se crea `membresia (usuario_id, copropiedad_id, rol, unidad_id?, desde, hasta)`, con varias filas por usuario.
  - La API recibe la copropiedad activa (un encabezado o la ruta), verifica que haya una membresía vigente y entonces fija el contexto.
  - Se agregan roles: consejo de administración, revisor fiscal, contador y comité de convivencia, al menos como lectores.
  - Se reescribe el ADR-006.

### 3. Cartera modelada como saldo, no como contabilidad · Grave
- **Qué pasa:** `cuenta.saldo` más cargos y pagos sueltos.
- **Casos que no caben:** pagos parciales y a qué deuda se aplican (la práctica es imputar primero a intereses), intereses de mora, cuotas extraordinarias, saldo a favor, acuerdos de pago, notas crédito, anulación de un recibo y cierre de periodo. Sin eso no se puede emitir el certificado de deuda que sirve para el cobro jurídico.
- **Qué cambiaría:** un libro de movimientos que solo agrega (cargo, interés, abono, ajuste), con aplicación de cada abono a cargos concretos. El saldo es una proyección. Nada se edita: se reversa con otro movimiento, igual que la auditoría del ADR-010.

### 4. Demasiada ceremonia para una persona; algunos módulos con poca cohesión · Importante
- **Qué pasa:** el ADR-003 exige domain, application e infrastructure en los ocho módulos. El propio capítulo de modificabilidad advierte contra aplicar Clean Architecture entera a todo.
- **Problemas de cohesión:**
  - `operacion` mezcla portería (el actor es el vigilante, todos los días) con mantenimientos y reservas (el administrador). Responde a actores distintos.
  - `certificados` es un caso particular de **documentos**, que también incluye plantillas, cartas y actas.
- **Qué cambiaría:**
  - Hexagonal completo solo donde hay tecnología cambiante o reglas densas: cartera (pasarela y libro), comunicaciones (canales), asambleas (quórum y mayorías) e identidad (proveedor de autenticación).
  - El resto, como portería o reservas, con controlador, servicio y repositorio, sin puertos.
  - Una propuesta de módulos ajustada al catálogo:

| Módulo | Contiene |
|---|---|
| identidad | usuarios, membresías, roles |
| copropiedad | unidades, residentes, vehículos, mascotas, parqueaderos, reglamento |
| finanzas | presupuesto, libro de cartera, recaudo, gastos, proveedores |
| solicitudes | permisos, PQRS, flujo de aprobación |
| documentos | plantillas, certificados, actas, archivo |
| gobierno | asambleas, quórum, votaciones, poderes, consejo |
| convivencia | multas y sanciones con debido proceso, comité |
| operacion | reservas, mantenimiento, inventario, pólizas |
| porteria | visitantes, correspondencia, novedades |
| comunicaciones | comunicados, canales, plantillas de aviso |

  Son más módulos, pero cada uno más pequeño y con un solo actor. No hace falta construirlos todos en la primera versión.

### 5. Eventos: la decisión está aceptada, pero el mecanismo no existe · Importante
- **Qué pasa:** el ADR-005 está aceptado y dice «falta decidir quién procesa la outbox». C4 dibuja un `worker.ts` permanente, que en Vercel no existe; allí el cron gratuito es muy limitado. Además, el esquema `plataforma` dice «cada módulo tiene su propia outbox», pero el diagrama muestra una sola.
- **Qué cambiaría:**
  - Una sola tabla outbox en `plataforma` hasta extraer el primer servicio.
  - Decidir el procesamiento junto con el despliegue. Opciones sin servidor permanente: procesar justo después del commit en la misma petición, con reintento por una tarea programada; `pg_cron` de Supabase; o una cola administrada (QStash, Inngest).
  - Si el despliegue será un servidor con proceso permanente, el worker vale; pero entonces Vercel no es el candidato para la API.
  - Dejar el ADR-005 como «Propuesta» hasta resolverlo.

### 6. Aislamiento con Prisma y RLS: el diablo está en la conexión · Importante
- **Qué pasa:** el ADR-006 fija la copropiedad «dentro de cada transacción». Con Prisma, eso obliga a envolver cada petición en una transacción interactiva y a usar `set_config('app.copropiedad', $1, true)`. Un `SET` de sesión no sirve con el pooler en modo transacción, que es el que se necesita en funciones sin servidor.
- **Riesgos:** una consulta fuera de la transacción ve todo, o no ve nada; y las transacciones largas agotan el pool.
- **Qué cambiaría:**
  - Un único acceso a datos que siempre abre la transacción con el contexto, con lint que prohíba usar el cliente de Prisma directamente.
  - Probar el RLS con el rol de la aplicación, no con `postgres`.
  - Escribirlo en el ADR, con el modo del pooler.

### 7. Asambleas: falta el quórum y el proceso legal · Importante
- **Qué pasa:** el modelo tiene votación, opción, voto y poder. No hay asamblea, convocatoria, asistencia ni acta.
- **Por qué importa:** una decisión sin quórum o sin la mayoría exigida no vale. La Ley 675 exige mayoría de coeficientes para deliberar y mayorías calificadas (70 %) para ciertas decisiones, contempla segunda convocatoria y reuniones no presenciales, y pide actas firmadas por presidente y secretario. Hay que verificar los detalles con un abogado.
- **Qué cambiaría:**
  - `asamblea (tipo, convocatoria, modalidad, estado)`, `asistencia (unidad, presente o representada, hora)`, y en cada votación su `mayoria_requerida`.
  - El voto exige asistencia registrada. Un apoderado puede tener varios poderes, con el límite que fije el reglamento.
  - Se define quién vota cuando una unidad tiene varios dueños.
  - El acta se genera desde documentos.

### 8. Falta definir dónde se desarrolla sin Docker · Importante
- La autenticación del ADR-007 y el RLS necesitan Postgres de verdad.
- **Propuesta:** un proyecto gratuito de Supabase solo para desarrollo, separado del de la demo, o Postgres instalado con Homebrew más un adaptador falso de autenticación para las pruebas. PGlite sirve para pruebas rápidas de dominio y repositorios, como ya se hizo en la demo.
- Escribirlo como ADR, porque condiciona cómo se corre todo.

---

## Hallazgos que pueden esperar

| # | Hallazgo | Recomendación |
|---|---|---|
| 9 | DES-1 (500 votos por minuto) es carga trivial; el riesgo real es la **disponibilidad durante la asamblea** | Agregar el escenario DISP-1: si la API cae durante una votación, no se pierde ningún voto y se retoma en ≤ 5 min. Probar 2.000 conexiones de lectura de resultados en vivo |
| 10 | Arranque en frío de NestJS en Vercel contra LAT-1 (p95 ≤ 500 ms) | Medirlo con un prototipo antes de comprometerse con Vercel para la API |
| 11 | SEG-2 (límite de intentos) lo hace Supabase Auth, no nosotros | Convertirlo en una verificación de configuración, no en un componente |
| 12 | Las horas de los escenarios MOD no están medidas | Medir con el primer cambio real y ajustar |
| 13 | Swagger desde Zod: NestJS no lo lee solo | Decidir la librería (`nestjs-zod` o `zod-openapi`) en el ADR-008 |
| 14 | «Funcional · Componentes» repite C4 nivel 3 | Quitar la vista funcional o dejarla solo con lo que C4 no muestra |
| 15 | El certificado verifica el saldo al pedirlo, no al emitirlo | Volver a comprobar el saldo en el momento de la emisión |
| 16 | Cambio de propietario o arrendatario | Probar que el historial (`desde` y `hasta`) cierra membresías, poderes y permisos pendientes |

## Seguridad y datos personales

- **Papeles según la Ley 1581:** la copropiedad es *responsable* del tratamiento y Semilla Lab es *encargada*. Hace falta un contrato de transmisión de datos con cada cliente, una política de tratamiento y la autorización de cada residente al entrar. Conviene que lo revise un abogado.
- **Portería:** cédulas, placas y fotos de visitantes son los datos más expuestos. Hay que guardar solo lo necesario, borrarlos automáticamente (por ejemplo a los 90 días) y que la vigilancia no vea la cartera ni los datos de otros.
- **Verificación pública de certificados (INT-3):** debe responder «válido, tipo, unidad y fecha», nunca nombre ni saldo. También limitar consultas para evitar que se enumeren códigos.
- **Morosos:** publicar listas de deudores en comunicados tiene restricciones legales. Conviene que la plantilla lo impida por defecto.
- **Menores de edad:** si se registran residentes menores, son datos que requieren tratamiento especial.
- **Faltan:** el modelo STRIDE, el cifrado de documentos subidos, la rotación de llaves y el plan de respaldo y restauración probado.

## Lo que no construiría todavía

Microservicios, cola externa, outbox por módulo, réplicas o partición de datos, pasarela de pagos real, WhatsApp, chat con IA, modo sin conexión de la PWA, versionado `/v2` y contratos guiados por el consumidor. Todo eso ya tiene su lugar en la arquitectura y entra cuando haya una medida que lo pida.

---

## Catálogo de funciones de un administrador y secretario de propiedad horizontal

Prioridad: **1** = primera versión vendible · **2** = siguiente · **3** = después. Las referencias legales son orientativas; verificar con un abogado y un contador.

### Registro de la copropiedad
| Función | Prioridad |
|---|---|
| Libro de registro de propietarios y residentes, con historial de cambios (la ley obliga al administrador a llevarlo) | 1 |
| Unidades con coeficiente, matrícula inmobiliaria y destinación | 1 |
| Vehículos, parqueaderos asignados y depósitos | 2 |
| Mascotas, con vacunación y póliza para razas de manejo especial | 2 |
| Reglamento de propiedad horizontal y manual de convivencia consultables | 1 |
| Importación masiva desde Excel | 1 |

### Finanzas y cartera
| Función | Prioridad |
|---|---|
| Presupuesto anual aprobado y cuotas calculadas por coeficiente | 1 |
| Facturación mensual de la administración, cuotas extraordinarias y otros cobros (parqueadero, salón) | 1 |
| Recaudo: registrar consignaciones, conciliar con el extracto bancario y generar recibos | 1 |
| Intereses de mora con la tasa máxima legal vigente | 1 |
| Estado de cuenta por unidad y reporte de cartera por edades | 1 |
| Paz y salvo y certificado de deuda (título ejecutivo para el cobro jurídico) | 1 |
| Acuerdos de pago y seguimiento | 2 |
| Descuento por pronto pago | 2 |
| Gastos y cuentas por pagar a proveedores, con soportes | 2 |
| Fondo de imprevistos (la ley pide al menos el 1 % del presupuesto) | 2 |
| Ejecución presupuestal y estados financieros para el consejo y la asamblea | 2 |
| Exportación a software contable y apoyo al revisor fiscal | 3 |
| Pago en línea (PSE o tarjeta) | 3 |

### Gobierno: asambleas y consejo
| Función | Prioridad |
|---|---|
| Convocatoria con anticipación legal, orden del día y envío certificado | 1 |
| Asistencia y quórum en vivo por coeficiente, presencial, virtual o mixta | 1 |
| Poderes con validación y límite por apoderado | 1 |
| Votaciones con mayoría simple o calificada según el tema | 1 |
| Segunda convocatoria | 2 |
| Decisiones por comunicación escrita, sin reunión | 3 |
| Acta generada automáticamente, firmas del presidente y del secretario, y publicación | 1 |
| Reuniones del consejo de administración, con actas y compromisos | 2 |
| Seguimiento de decisiones y tareas de la asamblea | 2 |

### Solicitudes y atención al residente
| Función | Prioridad |
|---|---|
| Permisos (mudanza, obra, trasteo) con doble aprobación cuando hay arrendatario | 1 |
| PQRS con radicado, tiempos de respuesta y respuesta escrita | 1 |
| Certificados: residencia, paz y salvo, deuda, con código verificable | 1 |
| Reporte de daños en zonas comunes, con foto | 2 |
| Encuestas rápidas sin valor de asamblea | 2 |

### Convivencia
| Función | Prioridad |
|---|---|
| Registro de quejas entre vecinos y gestión del comité de convivencia | 2 |
| Multas y sanciones con debido proceso: notificación, descargos, decisión y recurso | 2 |
| Registro de incidentes | 2 |

### Operación y mantenimiento
| Función | Prioridad |
|---|---|
| Reservas de zonas comunes con reglas, horarios, costo y depósito | 1 |
| Plan de mantenimiento preventivo (ascensores, bombas, planta eléctrica, fachada) con alertas | 2 |
| Órdenes de trabajo correctivas | 2 |
| Proveedores y contratos, con vencimientos y documentos (seguridad social, pólizas) | 2 |
| Póliza de zonas comunes (incendio y terremoto, obligatoria) con alerta de renovación | 2 |
| Inventario de bienes comunes | 3 |
| Certificaciones obligatorias, como inspección de ascensores y SG-SST de contratistas | 3 |

### Portería
| Función | Prioridad |
|---|---|
| Visitantes con preautorización del residente | 1 |
| Correspondencia y paquetes, con aviso y entrega firmada | 1 |
| Minuta digital de novedades por turno | 2 |
| Control de parqueadero de visitantes | 2 |
| Mudanzas autorizadas del día | 1 |

### Documentos y comunicaciones
| Función | Prioridad |
|---|---|
| Comunicados masivos segmentados (torre, morosos, propietarios) | 1 |
| Plantillas: cartas de cobro, citaciones, contratos de arrendamiento, circulares | 1 |
| Archivo documental con versiones (reglamento, actas, contratos, pólizas) | 2 |
| Cartelera digital | 2 |
| Avisos por correo; WhatsApp después | 1 / 3 |

### Informes de gestión
| Función | Prioridad |
|---|---|
| Panel del administrador: recaudo, cartera, solicitudes y vencimientos | 1 |
| Informe de gestión para la asamblea | 2 |
| Indicadores comparados entre copropiedades, para quien administra varias | 3 |

### Asistente Betty
| Función | Prioridad |
|---|---|
| Responder preguntas del residente con el reglamento y su estado de cuenta | 3 |
| Redactar comunicados, respuestas a PQRS y borradores de acta | 3 |

---

## Siguientes pasos sugeridos

1. Validar el catálogo y marcar qué entra en la primera versión.
2. Rehacer los módulos y la matriz de permisos con esa lista.
3. Corregir el modelo de identidad y el de cartera, y agregar asamblea y asistencia.
4. Escribir los ADR nuevos o reemplazados: membresías (reemplaza al 006), procesamiento de eventos (al 005), base de desarrollo y nivel de hexagonal por módulo (ajusta el 003).
5. Después, el modelo de amenazas, la disponibilidad y los costos.
