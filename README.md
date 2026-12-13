# Betty

Secretaria virtual para propiedad horizontal en Colombia.

## Correr en local
Requiere Node 20.19+ y pnpm. Sin Docker.

```bash
pnpm install
pnpm dev
```

- Web: http://localhost:5173
- API: http://localhost:3001/v1 · Swagger: http://localhost:3001/api/docs
- El primer arranque crea `apps/api/.env`. La contraseña de los usuarios de ejemplo es `DEV_PASSWORD`.
- Usuarios: `admin@demo.betty` (dos copropiedades), `maria@demo.betty` (propietaria), `camilo@demo.betty` (arrendatario), `pedro@demo.betty` (segundo propietario), `porteria@demo.betty`.
- La base es PGlite en memoria: se reinicia con los datos de ejemplo en cada arranque.

```bash
pnpm test
```

## Contra Supabase
1. Crea un proyecto y aplica `apps/api/prisma/migrations` en orden; después, `GRANT betty_app TO postgres;`.
2. Crea tu usuario en Authentication y regístralo en `identidad.usuario` con ese mismo id, con su copropiedad y membresía `admin` (`semilla.sql` muestra las columnas; no la ejecutes allí, son datos de ejemplo).
3. En `apps/api/.env`: `AUTH_MODE=supabase`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` y `DATABASE_URL` (cadena «Session pooler» del proyecto).
4. Para crear personas desde Residentes, `SUPABASE_SECRET_KEY` (nunca en el repositorio ni en la web). La administración escribe una contraseña temporal (o Betty la genera) y la persona debe cambiarla en su primer ingreso. Si la olvida, todavía no hay recuperación desde la app.

## Mapa
| Carpeta | Contiene |
|---|---|
| `apps/api/src/plataforma` | Acceso a datos con contexto, guardia de acceso, validación |
| `apps/api/src/modules/identidad` | Hexagonal: usuarios, membresías, ingreso |
| `apps/api/src/modules/copropiedad` | Simple: copropiedades, unidades, personas, marca y reglamento |
| `apps/api/src/modules/solicitudes` | Simple: permisos; los estados están en `domain/estados.ts` |
| `apps/api/src/modules/finanzas` | Hexagonal: libro de movimientos, imputación, recibos |
| `apps/api/src/modules/documentos` | Simple: certificados y verificación pública |
| `apps/api/src/modules/comunicaciones` | Hexagonal: comunicados por grupo |
| `apps/api/src/modules/gobierno` | Hexagonal: asambleas, poderes, quórum, votaciones y acta |
| `apps/api/src/modules/operacion` | Simple: zonas comunes y reservas, aprobadas con el flujo de `solicitudes` |
| `apps/api/src/modules/porteria` | Simple: visitantes y paquetes; borrado a los 90 días |
| `apps/api/prisma` | Migraciones SQL (fuente de verdad), esquema de Prisma y datos de ejemplo |
| `apps/web` | React: ingreso, copropiedad activa, unidades, permisos, certificados, cartera, comunicados, asambleas, reservas, portería, residentes, ajustes |
| `packages/contracts` | Esquemas Zod compartidos; de ellos sale el OpenAPI |

**Agregar un módulo:** carpeta en `modules/` con `index.ts`, su esquema y políticas RLS en una migración nueva, e importarlo en `app.module.ts`. `test/fronteras.test.ts` impide saltarse las fronteras.

## Seguridad: qué protege cada capa
1. **Guardia:** token → membresía vigente en `X-Copropiedad` → rol. Una ruta sin `@Roles` queda cerrada.
2. **RLS:** cada consulta corre como `betty_app` (sin `BYPASSRLS`) con la copropiedad fijada en la transacción. En producción el usuario de conexión debe ser miembro de `betty_app`.
3. **Auditoría:** solo se agrega; registra accesos negados, decisiones, cargos, pagos y emisiones. El libro de cartera tampoco se edita.

El RLS aísla copropiedades, no propietarios: que cada uno vea solo sus unidades lo aplica la API.

## Licencias de terceros
El editor de texto es TinyMCE alojado en la propia web y usado bajo **GPL** (`licenseKey="gpl"` en `apps/web/src/ui/EditorRico.tsx`). Antes de vender o entregar licencias de Betty, revisar con un abogado si eso es compatible o comprar la licencia comercial de TinyMCE.

## Estado
Fases 1 a 5: permisos, certificados, cartera, comunicados, asambleas, reservas, portería, residentes y marca.

Límites conocidos de la fase 3: pagos simulados; sin intereses automáticos, saldo a favor, reversos, presupuesto ni conciliación bancaria; el certificado se consulta e imprime desde la web (sin PDF ni plantillas).

Límites conocidos de la fase 4: los comunicados solo se ven en la app (sin correo) y lo leído se recuerda por navegador; las asambleas no tienen segunda convocatoria, el apoderado debe ser usuario de la copropiedad y el acta se imprime desde la web con la asistencia y los totales, sin pasar por `documentos`.

Límites conocidos de la fase 5: las personas nuevas entran en local con `DEV_PASSWORD` y contra Supabase con una contraseña temporal que cambian al entrar, sin recuperación si la olvidan; no se crean copropiedades ni más administradores desde la app; las reservas no tienen tarifas ni horarios por zona, y las zonas no se editan ni se borran; portería sin minuta ni parqueadero de visitantes.

Reglas de asamblea por defecto (se cambian en Ajustes; **confirmarlas con un abogado**): quórum de más del 50 % de los coeficientes y al menos dos unidades; mayoría simple sobre lo presente y calificada del 70 % del total; máximo 2 poderes por apoderado; la ordinaria se convoca con 15 días.

Pendiente: ingreso de Supabase en la web, migraciones contra Supabase, PWA, shadcn/ui, Playwright y los demás módulos.

## Integración continua
`.github/workflows/ci.yml` corre en cada push a `main` y en cada pull request:

| Qué | Cómo |
|---|---|
| Pruebas y compilación | `pnpm test:cov` y `pnpm build` |
| Calidad | SonarQube Cloud, solo si existe el secreto `SONAR_TOKEN` |
| Dependencias | `pnpm audit` (falla desde severidad alta), revisión en pull requests y Dependabot |
| Código | CodeQL |

**Activar Sonar:** en sonarcloud.io, importa el repositorio, desactiva «Automatic Analysis», genera un token y guárdalo en GitHub como secreto `SONAR_TOKEN`. Revisa que `sonar-project.properties` tenga la organización y la clave que te asigne.

## Arquitectura
- Documento: `docs/arquitectura/index.html` (necesita internet para los diagramas).
- Decisiones: `docs/adr/`
