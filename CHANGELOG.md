# Registro de cambios (CHANGELOG)

Todos los cambios relevantes del proyecto se documentan en este archivo.
El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el proyecto usa [Versionado Semántico](https://semver.org/lang/es/).

## [Sin publicar]

## [2.1.0] - 2026-12-13
Cambio controlado SC-003 sobre la línea base `v2.0.0`.

### Agregado
- Estado de cita `No asistió` y endpoint `PATCH /api/citas/:id/inasistencia`, permitido solo cuando la cita ya terminó (SC-003)
- Botón «No asistió» y filtro por ese estado en la agenda del médico y de la recepcionista (SC-003)
- Script de migración `database/migraciones/v2.1.0_estado_no_asistio.sql` para bases creadas con v2.0.0 (SC-003)

### Modificado
- La restricción `chk_cita_estado` admite el nuevo estado; el dashboard no cuenta las inasistencias en «Citas de hoy» (SC-003)
- `docs/API.md` y `docs/MODELO_DATOS.md`: nuevo endpoint y diagrama de estados de la cita (SC-003)

### Pruebas
- 3 pruebas de la API (cita vencida, cita no terminada y cita inexistente) y 3 pruebas unitarias de las reglas de estado en el frontend (SC-003)


<!--
Cada integrante agrega su línea en la sección que corresponda, dentro de su
propia rama y antes de abrir el pull request. Formato:
- Descripción breve del cambio (#issue, PR #número) – @usuario
Al publicar v1.1.0 todo este bloque pasa a la sección [1.1.0].
-->

### Agregado
- Autenticación JWT en la API: todas las rutas `/api` exigen token, excepto el login y `/api/health` (`backend/app.js`) (#2) – @YbelisseUS
- Interceptor `auth.interceptor.ts` que envía el token en cada petición y cierra la sesión ante un 401 (#2) – @YbelisseUS
- Guard `rolGuard` que protege las rutas del frontend según el rol (Admin, Medico, Recepcionista) (#2) – @YbelisseUS

### Pruebas
- _(Integrante 3)_ Pruebas de especialidades y recepcionistas; ejecución automática en GitHub Actions (#3, PR #__) – @usuario3

### Documentación
- Guía de trabajo en equipo con Git y archivo de prueba para conflictos (`docs/GUIA_GIT_EQUIPO.md`, `docs/pruebas/`) (#1, PR #__) – @Jackssuwu
- Guía de instalación con pgAdmin, configuración y solución de problemas (`docs/INSTALACION.md`) (#1, PR #__) – @Jackssuwu
- Documentación de la API REST, modelo de datos con diagrama entidad-relación y manual de usuario por rol (`docs/API.md`, `docs/MODELO_DATOS.md`, `docs/MANUAL_USUARIO.md`) (#4) – @CarlosDaniel-pro

### Cambiado

### Corregido

## [1.0.0] - 2026-12-09

Primera versión estable registrada en Git. Corresponde al proyecto de la semana 13 con la base de datos y el código alineados y funcionando.

### Agregado
- Repositorio con estructura `backend/`, `frontend/`, `database/`, `docs/` y `.github/`.
- `README.md` con descripción, instalación y flujo de trabajo; `.gitignore` que excluye dependencias y archivos `.env`.
- Plantillas de GitHub para solicitudes de cambio, reportes de error y pull requests.
- Script `backend/scripts/cambiar-password.js` y ruta `GET /api/health`.

### Corregido – Base de datos (`database/salud360.sql`)
- El volcado original no se podía restaurar en PostgreSQL < 17 (`transaction_timeout`, `\restrict`); el nuevo script funciona en PostgreSQL 14+ y desde el Query Tool de pgAdmin.
- Las contraseñas de `usuarios` estaban en texto plano (`hash_admin123`) y el inicio de sesión con bcrypt nunca funcionaba; ahora son hashes bcrypt.
- Nombres de roles alineados con el frontend: `Doctor` → `Medico`, `Recepcion` → `Recepcionista`.
- Columnas renombradas para coincidir con la API: `especialidad.nombres` → `nombre`, `diagnostico.clave` → `codigo`.
- Estados de cita unificados (`Agendada`, `Finalizada`, `Cancelada`) con restricción `CHECK`; antes los triggers usaban mayúsculas y la API minúsculas, por lo que no se detectaban choques de citas.
- Los triggers validaban el horario incluso al **cancelar o finalizar** una cita; si el horario del médico había cambiado, la cita no se podía cerrar. Ahora solo validan cuando la cita queda agendada y cambia su fecha, hora, médico, paciente o especialidad.
- Los triggers de baja solo consideran citas futuras; se valida que el médico de la cita esté activo.
- Se agregaron `historial_paciente.id_cita` y `fecha_registro`; la estatura se valida en metros (0–3) para que el IMC calculado sea correcto.
- Restricciones `UNIQUE` (correo, persona por rol, médico-especialidad, rol-usuario) e índices para las consultas de agenda.
- Jornadas de lunes a sábado para los médicos de prueba y citas de ejemplo para el día de carga y el siguiente.

### Corregido – Backend
- Las consultas apuntaban a tablas y columnas inexistentes (`usuario`, `correo_electronico`, `historial_medico`, `historial_diagnostico`, `medico.id_usuario`, `recepcionista.id_usuario`, `paciente.direccion`, `horario_medico.duracion`); se reescribieron según el esquema real.
- Inicio de sesión por correo o nombre de usuario, verificando que la cuenta, la persona y el rol estén activos.
- Las fechas se devuelven como `YYYY-MM-DD` y las horas como `HH:MM` (antes la zona horaria desplazaba el día de la cita).
- Los errores de triggers y restricciones se devuelven como 400/409 con mensaje claro en lugar de 500.
- Se agregó la ruta `DELETE /api/historiales/:id` que usaba el frontend.
- Desactivar médicos o recepcionistas también bloquea su cuenta de acceso.
- Se eliminó la dependencia nativa `bcrypt` (no se usaba y fallaba al instalar en Windows).
- Separación `app.js` / `index.js`, validación de variables de entorno y archivo `.env.example`.

### Corregido – Frontend
- La agenda calculaba "hoy" en UTC; en Ecuador después de las 19:00 mostraba el día siguiente.
- Al editar un historial se borraban sus diagnósticos; ahora se cargan los existentes.
- El médico ve también sus citas finalizadas y canceladas en la agenda.
- Pruebas unitarias desactualizadas (`tsconfig.spec.json` faltante y nombres de componentes incorrectos).

### Pruebas
- 9 pruebas de integración de la API (`backend/test/api.test.js`).
- 7 pruebas unitarias de Angular (agenda, historial, servicio de alertas).

[Sin publicar]: https://github.com/Jackssuwu/Salud360/compare/v2.1.0...HEAD
[2.1.0]: https://github.com/Jackssuwu/Salud360/compare/v2.0.0...v2.1.0
[1.0.0]: https://github.com/Jackssuwu/Salud360/releases/tag/v1.0.0
