# Revisión de arquitectura de Betty

> Edita lo marcado con ✏️ antes de enviarlo.

## Tu papel
Actúa como arquitecto de software senior y revisa la arquitectura de Betty. **No escribas código ni cambies archivos:** entrega un informe. Sé crítico: prefiero saber qué está mal o sobra antes de desarrollar.

Material (si no puedes leer mi disco, adjunto los archivos):
- Documento: `/Users/andresgarcia/Downloads/ARQ/betty-monorepo/docs/arquitectura/index.html`
- Decisiones: `/Users/andresgarcia/Downloads/ARQ/betty-monorepo/docs/adr/`
- Demo actual, solo como referencia de las reglas: `/Users/andresgarcia/Downloads/ARQ/betty/supabase/migrations/001_betty.sql`
- Marco teórico: https://arquibook.virtual.uniandes.edu.co/arti4109

## El problema
En Colombia, quien administra una propiedad horizontal atiende a mano certificados, cobro de la administración, comunicados masivos, plantillas (contratos de arrendamiento, cartas), asambleas y votaciones, permisos y solicitudes.

Betty es una "secretaria virtual" que centraliza ese trabajo. Es un software que se **licencia a varias copropiedades**: cada cliente ve su propio nombre, color y dominio, como si fuera suyo.

✏️ Quién lo vende y a quién: Semilla Lab, a administradores o conjuntos residenciales.

## Usuarios
| Rol | Qué hace |
|---|---|
| Administrador | Gestiona unidades y residentes, aprueba solicitudes, emite certificados, envía comunicados, maneja cartera y asambleas |
| Propietario | Autoriza lo que pide su arrendatario, paga, vota, da poderes |
| Arrendatario | Pide permisos y certificados; paga solo si el propietario lo habilita |
| Portería | Registra visitantes, paquetes y mudanzas |

## Reglas que no pueden fallar
- Lo que pide un arrendatario lo aprueba primero el propietario y después la administración. Si el propietario rechaza, no llega a la administración.
- No hay paz y salvo con saldo pendiente. Los certificados llevan un código verificable.
- Las votaciones se ponderan por coeficiente, con un voto por unidad. El arrendatario solo vota con poder.
- Una copropiedad nunca puede ver datos de otra.

## Restricciones
- ✏️ Equipo: una persona con apoyo de IA.
- ✏️ Presupuesto de infraestructura: bajo mientras no haya clientes.
- ✏️ Plazo: sin definir.
- Todo en TypeScript. Monorepo. Web en React y API en NestJS con arquitectura hexagonal. API documentada con Swagger.
- Hoy no se quiere usar Docker. No está decidido dónde desplegar; Vercel es candidato.
- Debe poder pasar a microservicios más adelante sin reescribir el negocio.
- Aplica la Ley 1581 de 2012 de datos personales.

## Atributos de calidad
Modificabilidad, latencia, desempeño, escalabilidad, seguridad e interoperabilidad.

✏️ Carga supuesta (la propuso la IA, sin datos reales): 50 copropiedades, 10.000 unidades, 20.000 usuarios, 500 votos en un minuto.

## Lo propuesto
Una sola API con ocho módulos hexagonales (identidad, copropiedades, solicitudes, certificados, cartera, asambleas, operacion, comunicaciones), un esquema de Postgres por módulo, eventos con outbox, aislamiento por `copropiedad_id` en la API y con RLS, y Supabase Auth.

## Debilidades que ya conozco
- No hay casos de uso ni matriz de permisos por rol.
- Faltan disponibilidad, modelo de amenazas (STRIDE) y costos.
- No está resuelto quién procesa la outbox si la API corre en funciones sin proceso permanente.
- Un usuario pertenece a una sola copropiedad.
- Falta definir la base de datos de desarrollo sin Docker.
- Las vistas «Funcional · Componentes» y C4 nivel 3 repiten información.

## Preguntas
1. ¿Ocho módulos y esta separación son demasiado para el tamaño del equipo? ¿Cuáles unirías o quitarías?
2. ¿Las fronteras permiten de verdad extraer microservicios? ¿Dónde se rompería primero, sobre todo en consistencia?
3. ¿Los escenarios de calidad son medibles y realistas? ¿Cuáles sobran o faltan?
4. ¿Algún ADR está mal justificado, se contradice con otro o ignora una alternativa mejor?
5. ¿El modelo de datos soporta las reglas de arriba? Busca casos que no quepan (varias unidades, cambio de propietario o arrendatario, poderes, pagos parciales, historial).
6. ¿Los diagramas son coherentes entre sí y con los ADR?
7. ¿Qué riesgos de seguridad y de datos personales ves?

## Cómo quiero la respuesta
En español. Primero un veredicto en cinco líneas. Después los hallazgos ordenados por gravedad, cada uno con: qué pasa, dónde está, por qué importa y qué cambiarías. Distingue lo que hay que corregir antes de desarrollar de lo que puede esperar. Termina con lo que **no** deberíamos construir todavía.
