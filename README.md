# Salud360 – Sistema de gestión clínica

Salud360 es una aplicación web para la gestión de una clínica: administración de médicos, especialidades y recepcionistas, registro de pacientes, agendamiento de citas médicas con validación de horarios y elaboración del historial clínico con diagnósticos CIE-10.

Proyecto de la asignatura **Ingeniería de Software** – Universidad Técnica de Machala.

**Repositorio:** <https://github.com/Jackssuwu/Salud360>

**Versión actual:** `v1.0.0` (09/12/2026) – ver [CHANGELOG.md](CHANGELOG.md)

## Equipo y distribución del trabajo

| # | Integrante | Usuario GitHub | Responsabilidad | Rama | Issue | Estado |
|---|---|---|---|---|---|---|
| 1 | Jackeline Mishell Toapanta | `@Jackssuwu` | Repositorio, versión inicial `v1.0.0`, puesta en marcha y guía de instalación | `rama/Toapanta` | #1 | En revisión |
| 2 | Ybelisse Emely Ullauri Sánchez | `@YbelisseUS` | Autenticación JWT en la API y rutas protegidas por rol | `rama/Ullauri` | #2 | En revisión |
| 3 | _Nombre Apellido_ | `@usuario3` | Pruebas automáticas e integración continua (GitHub Actions) | `test/pruebas-y-ci` | #3 | Pendiente |
| 4 | _Nombre Apellido_ | `@usuario4` | Documentación de la API, modelo de datos y manual de usuario | `docs/manual-y-api` | #4 | Pendiente |

> Cada integrante actualiza su fila (nombre, usuario y estado) en su propia rama. Las instrucciones detalladas de cada tarea están en [docs/GUIA_GIT_EQUIPO.md](docs/GUIA_GIT_EQUIPO.md).

## Funcionalidades por rol

| Rol | Funcionalidades |
|---|---|
| **Admin** | Panel con estadísticas, CRUD de especialidades, médicos (con especialidades y horarios de atención) y recepcionistas |
| **Médico** | Agenda de citas (atender, cancelar), historial clínico con signos vitales, IMC automático y diagnósticos CIE-10, listado de pacientes |
| **Recepcionista** | Agenda general filtrable por médico, reprogramación y cancelación de citas, registro de pacientes y agendamiento |

Reglas de negocio garantizadas en la base de datos mediante *triggers*:

- La cita debe estar dentro de la jornada laboral del médico (RQ_40).
- Un médico no puede tener dos citas que se crucen; un paciente tampoco.
- El médico debe estar activo y adscrito a la especialidad de la cita.
- No se puede desactivar un médico o paciente con citas futuras pendientes.
- La cédula debe tener 10 dígitos y la fecha de nacimiento no puede ser futura.

## Tecnologías

| Capa | Tecnología |
|---|---|
| Frontend | Angular 21, Bootstrap 5, SweetAlert2 |
| Backend | Node.js 20+, Express 5, JWT, bcryptjs |
| Base de datos | PostgreSQL 14+ administrado con pgAdmin 4 |
| Pruebas | `node:test` (API), Vitest (Angular) |

## Estructura del repositorio

```
Salud360/
├── backend/              API REST (Express)
│   ├── app.js            Rutas y lógica de la API
│   ├── index.js          Punto de entrada (levanta el servidor)
│   ├── db.js             Conexión a PostgreSQL y transacciones
│   ├── scripts/          Utilidades (cambiar contraseñas)
│   ├── test/             Pruebas de integración de la API
│   └── .env.example      Plantilla de variables de entorno
├── frontend/             Aplicación Angular
│   └── src/app/
│       ├── core/         Servicios, modelos e interceptores
│       ├── features/     Pantallas por rol (admin, medico, auth)
│       └── shared/       Layout, navbar y componentes comunes
├── database/
│   └── salud360.sql      Esquema, datos de prueba y triggers
├── docs/
│   ├── INSTALACION.md       Instalación con pgAdmin y solución de problemas
│   ├── GUIA_GIT_EQUIPO.md   Paso a paso de ramas, PR, conflicto y versiones
│   ├── API.md               Endpoints de la API REST
│   ├── MODELO_DATOS.md      Tablas, diagrama entidad-relación y triggers
│   ├── MANUAL_USUARIO.md    Uso del sistema por rol
│   ├── pruebas/             Archivo para el ejercicio de conflicto
│   └── evidencias/          Capturas para el informe
├── .github/              Plantillas de issues y pull requests
├── CHANGELOG.md          Registro de cambios por versión
└── README.md
```

## Instalación y ejecución

> Guía detallada paso a paso y solución de errores: [docs/INSTALACION.md](docs/INSTALACION.md)

### Requisitos

- PostgreSQL 14 o superior con pgAdmin 4
- Node.js 22 LTS (o 20.19+)

### 1. Base de datos (pgAdmin)

1. En pgAdmin, conectarse al servidor PostgreSQL.
2. Clic derecho en **Databases → Create → Database…** → nombre `salud360` → **Save**.
3. Clic derecho en `salud360` → **Query Tool** → abrir `database/salud360.sql` → **Execute (F5)**.
4. Comprobar en **salud360 → Schemas → public → Tables** que existen 14 tablas.

Por consola: `createdb -U postgres salud360` y `psql -U postgres -d salud360 -f database/salud360.sql`.

El script es re-ejecutable: borra y vuelve a crear el esquema `public`.

### 2. Backend

```bash
cd backend
copy .env.example .env      # Linux/Mac: cp .env.example .env
# completar .env con la contraseña de PostgreSQL y un JWT_SECRET propio
npm install
npm start                   # http://localhost:3000
```

Comprobación: <http://localhost:3000/api/health> debe responder `{"estado":"ok","baseDeDatos":"conectada"}`.

### 3. Frontend (en otra terminal)

```bash
cd frontend
npm install
npm start                   # http://localhost:4200
```

### Cuentas de prueba

| Rol | Correo |
|---|---|
| Admin | `admin@salud360.com` |
| Médico | `lgomez@salud360.com`, `rvera@salud360.com`, `dmora@salud360.com` |
| Recepcionista | `mruiz@salud360.com`, `jponce@salud360.com` |

La contraseña de demostración se comparte de forma privada dentro del equipo (no se publica en el repositorio). Para asignar una nueva:

```bash
cd backend
node scripts/cambiar-password.js admin@salud360.com NuevaClave123
```

## Pruebas

```bash
# API (requiere la base de datos cargada y el archivo .env con TEST_PASSWORD)
cd backend && npm test

# Frontend
cd frontend && npx ng test --watch=false
```

## Flujo de trabajo con Git

- `main` contiene siempre una versión estable; está protegida y nadie hace *push* directo.
- Cada integrante trabaja en su propia rama (`feature/...`, `fix/...`, `docs/...`, `test/...`) y hace al menos 3 commits.
- Los commits siguen [Conventional Commits](https://www.conventionalcommits.org/es/) y terminan con el issue: `feat(backend): middleware JWT (#2)`.
- Los cambios se integran mediante *pull request* revisado y aprobado por otro integrante; el PR incluye `Closes #N`.
- Cada integrante registra su cambio en `CHANGELOG.md`, sección **[Sin publicar]**.
- Las versiones se marcan con etiquetas semánticas (`v1.0.0`, `v1.1.0`).

## Seguridad

- El archivo `backend/.env` está excluido por `.gitignore`; solo se versiona `.env.example`.
- Las contraseñas de los usuarios se guardan como hash bcrypt.
- No se deben subir contraseñas, claves API ni datos reales de pacientes, ni mostrarlos en capturas o videos.
