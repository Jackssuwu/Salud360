# Guía de trabajo con Git y GitHub – Salud360

Guía paso a paso para los cuatro ejercicios de la actividad. Está pensada para un equipo de **4 integrantes** (si son 3, el integrante 4 se omite o sus tareas se reparten).

> **Regla de oro:** cada integrante hace sus commits **desde su propia computadora y con su propia cuenta de GitHub**. El docente verificará el historial real; los commits hechos por otra persona no cuentan como participación.

## 0. Preparación (cada integrante)

```bash
git --version                                   # instalar Git si no existe
git config --global user.name  "Nombre Apellido"
git config --global user.email "correo@usado.en.github"   # mismo correo de GitHub
git config --global init.defaultBranch main
git config --global pull.rebase false           # al hacer pull se hace merge (más fácil de explicar)
```

Opcional pero recomendado: instalar [GitHub CLI](https://cli.github.com/) y ejecutar `gh auth login`.

Roles sugeridos:

| Integrante | Rol en Git | Rama | Issue |
|---|---|---|---|
| 1 (líder) | Crea el repositorio, protege `main`, publica las versiones; guía de instalación | `docs/guia-instalacion` | #1 |
| 2 | Desarrollo | `feature/autenticacion-jwt` | #2 |
| 3 | Pruebas | `test/pruebas-y-ci` | #3 |
| 4 | Documentación | `docs/manual-y-api` | #4 |

Cada PR lo revisa **otro** integrante (1 revisa a 2, 2 a 3, 3 a 4, 4 a 1).

---

## Ejercicio 1 – Creación y configuración del repositorio (integrante 1)

### 1.1 Crear el repositorio en GitHub

GitHub → **New repository** → nombre `Salud360`, visibilidad pública (o privada agregando al docente), **sin** README ni .gitignore (ya vienen en el proyecto).

### 1.2 a 1.4 Estructura, README y .gitignore

El proyecto ya trae la estructura de carpetas (`backend/`, `frontend/`, `database/`, `docs/`, `.github/`), el `README.md` y un `.gitignore` que excluye `node_modules/`, `dist/` y **todos los `.env`**. Antes del primer commit:

1. Completar la tabla de integrantes del `README.md`.
2. Verificar que **no exista** `backend/.env` dentro de la carpeta (solo `backend/.env.example`).

### 1.5 Registrar la versión inicial

```bash
cd Salud360
git init
git status                      # revisar: no deben aparecer .env ni node_modules
git add .
git commit -m "chore: versión inicial de Salud360 con base de datos corregida"
git branch -M main
git remote add origin https://github.com/USUARIO/Salud360.git
git push -u origin main
```

### 1.6 Etiqueta de la primera versión

```bash
git tag -a v1.0.0 -m "Versión 1.0.0: primera versión estable de Salud360"
git push origin v1.0.0
```

En GitHub → **Releases → Draft a new release** → elegir `v1.0.0`, título "Salud360 v1.0.0" y pegar la sección `[1.0.0]` del `CHANGELOG.md` (reemplazar `AAAA-MM-DD` por la fecha real en un commit posterior o antes del commit inicial).

### 1.7 Configuración colaborativa

- **Settings → Collaborators** → invitar a los demás integrantes (y al docente si es privado).
- **Settings → Branches → Add rule** para `main`: *Require a pull request before merging* y *Require approvals: 1*. Así nadie puede subir directo a `main` y toda integración pasa por revisión.
- **Issues → Labels**: crear `solicitud de cambio` (las plantillas de `.github/` ya la usan).

**Evidencias:** página principal del repo, `git log --oneline --decorate`, pestaña *Tags/Releases*, regla de protección.

---

## Ejercicio 4 (parte 1) – Registrar las solicitudes de cambio *antes* de programar

Conviene crear los issues primero para luego enlazarlos desde commits y PRs. Cada integrante crea el suyo en **Issues → New issue → Solicitud de cambio**:

| # | Título | Criterios de aceptación |
|---|---|---|
| 1 | Guía de instalación con pgAdmin y solución de problemas | Existe `docs/INSTALACION.md`; un compañero instala el proyecto siguiéndola sin ayuda |
| 2 | Proteger la API con autenticación JWT y rutas por rol | Sin token la API responde 401; el frontend envía el token; cada rol solo entra a sus rutas |
| 3 | Ampliar pruebas automáticas e integración continua | Nuevas pruebas pasan; GitHub Actions ejecuta las pruebas en cada PR |
| 4 | Documentar la API, el modelo de datos y el manual de usuario | Existen `docs/API.md`, `docs/MODELO_DATOS.md` y `docs/MANUAL_USUARIO.md` |
| 5 _(opcional, si hay un 5.º integrante)_ | Centralizar la URL de la API en un archivo de entorno | No queda ningún `http://localhost:3000` en `src/app`; `ng build` compila |

Con GitHub CLI: `gh issue create --title "..." --body "..." --label "solicitud de cambio" --assignee @me`.

---

## Ejercicio 2 – Desarrollo colaborativo mediante ramas

### Flujo que repite cada integrante

```bash
git clone https://github.com/USUARIO/Salud360.git      # solo la primera vez
cd Salud360
git switch main && git pull
git switch -c feature/mi-rama                          # crear la rama
# ... programar, probar ...
git add <archivos>
git commit -m "feat(frontend): descripción clara (#N)"  # (#N) enlaza el commit con el issue
git push -u origin feature/mi-rama
```

Formato de mensajes ([Conventional Commits](https://www.conventionalcommits.org/es/)): `feat`, `fix`, `docs`, `test`, `refactor`, `chore` + alcance + descripción + `(#issue)`.

Al terminar los 3 commits: agregar una línea en `CHANGELOG.md` → `[Sin publicar]` (puede ser parte del tercer commit) y abrir el PR:

```bash
gh pr create --base main --title "Guía de instalación (#1)" --body "Closes #1"
```

o desde GitHub → **Compare & pull request**. La plantilla `.github/pull_request_template.md` se carga sola. En **Reviewers** asignar al compañero.

### Revisión del PR (el revisor)

1. Pestaña **Files changed** → comentar al menos una línea (sugerencia, pregunta o aprobación).
2. Probar localmente si es necesario: `git fetch && git switch feature/la-rama`.
3. **Review changes → Approve** (o *Request changes* si algo falla; el autor corrige con un nuevo commit en la misma rama).
4. **Merge pull request** (lo hace el autor o el líder). El issue se cierra solo gracias a `Closes #N`.

Después de cada merge, todos actualizan: `git switch main && git pull`.

### Integrante 1 – `docs/guia-instalacion` (Issue #1)

Además del repositorio y la versión `v1.0.0`, el líder agrega la documentación de trabajo del equipo y la guía de instalación. Esta rama conviene integrarla **primero**, porque los demás usan esta guía.

- **Commit 1** – carpeta `docs/` con esta guía (`GUIA_GIT_EQUIPO.md`), el archivo de prueba `docs/pruebas/conflicto.md` y `docs/evidencias/`.
  `git commit -m "docs: agregar guía de trabajo del equipo y archivo de prueba de conflictos (#1)"`
- **Commit 2** – `docs/INSTALACION.md`: instalación con pgAdmin, configuración de `.env`, arranque y problemas frecuentes.
  `git commit -m "docs: guía de instalación con pgAdmin y solución de problemas (#1)"`
- **Commit 3** – enlazar las guías desde el `README.md`, completar la fila del integrante 1, corregir los enlaces del `CHANGELOG.md` y agregar la línea en `[Sin publicar]`.
  `git commit -m "docs: enlazar guías en README y actualizar CHANGELOG (#1)"`

### Tarea opcional (5.º integrante) – `feature/api-url-environment` (Issue #5)

Hoy la URL `http://localhost:3000` está escrita en 11 archivos del frontend.

**Commit 1** – crear `frontend/src/environments/environment.ts`:

```ts
export const environment = {
  apiUrl: 'http://localhost:3000/api'
};
```
`git commit -m "feat(frontend): agregar archivo de entorno con la URL de la API (#5)"`

**Commit 2** – usarlo en los servicios de `src/app/core/services/` y `src/app/shared/services/`:

```ts
import { environment } from '../../../environments/environment';
// ...
private apiUrl = `${environment.apiUrl}/especialidades`;
```
`git commit -m "refactor(frontend): servicios usan environment.apiUrl (#5)"`

**Commit 3** – reemplazar en los componentes (`navbar`, `dashboard`, `agenda`, `historial`, `lista-pacientes`). Verificar:

```bash
cd frontend
grep -rn "localhost:3000" src/app      # no debe mostrar nada
npx ng build
```
`git commit -m "refactor(frontend): componentes usan environment.apiUrl (#5)"`

### Integrante 2 – `feature/autenticacion-jwt` (Issue #2)

**Commit 1** – en `backend/app.js`, justo después de `app.use(express.json());`:

```js
// Exige un token JWT válido en todas las rutas /api excepto login y health
function verificarToken(req, res, next) {
    const [tipo, token] = (req.headers.authorization || '').split(' ');
    if (tipo !== 'Bearer' || !token) {
        return res.status(401).json({ error: 'Token de acceso requerido' });
    }
    try {
        req.usuario = jwt.verify(token, process.env.JWT_SECRET);
        next();
    } catch {
        return res.status(401).json({ error: 'Sesión expirada o token inválido' });
    }
}
const RUTAS_PUBLICAS = ['/auth/login', '/health'];
app.use('/api', (req, res, next) =>
    RUTAS_PUBLICAS.includes(req.path) ? next() : verificarToken(req, res, next));
```

Actualizar `backend/test/api.test.js` para que las pruebas envíen el token: declarar `let token = '';`, en la función `api` usar `headers: { 'Content-Type': 'application/json', Authorization: \`Bearer ${token}\` }`, y al final del `before` hacer login como admin y guardar `token = login.datos.token`. Agregar la prueba:

```js
test('sin token la API responde 401', async () => {
    const r = await fetch(base + '/api/pacientes');
    assert.equal(r.status, 401);
});
```
`git commit -m "feat(backend): middleware JWT para proteger la API (#2)"`

**Commit 2** – `frontend/src/app/core/interceptors/auth.interceptor.ts`:

```ts
import { HttpInterceptorFn } from '@angular/common/http';

/** Agrega el token JWT guardado al iniciar sesión en cada petición a la API. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = localStorage.getItem('token');
  if (!token) return next(req);
  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
```

y en `app.config.ts`: `provideHttpClient(withInterceptors([authInterceptor]))` (importar `withInterceptors` de `@angular/common/http`).
`git commit -m "feat(frontend): interceptor que envía el token JWT (#2)"`

**Commit 3** – `frontend/src/app/core/guards/rol.guard.ts`:

```ts
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

/** Permite el acceso solo si hay sesión y el rol coincide con alguno de los indicados. */
export const rolGuard = (...roles: string[]): CanActivateFn => () => {
  const router = inject(Router);
  const token = localStorage.getItem('token');
  const rol = localStorage.getItem('rol') || '';
  return token && roles.includes(rol) ? true : router.parseUrl('/login');
};
```

y en `app.routes.ts` agregar a cada ruta, por ejemplo `canActivate: [rolGuard('Admin')]`, `canActivate: [rolGuard('Medico')]`, `canActivate: [rolGuard('Recepcionista')]`.
`git commit -m "feat(frontend): guard de rutas por rol (#2)"`

> Si se hace la tarea opcional, ella y la del integrante 2 modifican archivos cercanos del frontend; quien integre segundo debe hacer `git pull origin main` en su rama antes del PR. Si aparece un conflicto real, se resuelve igual que en el Ejercicio 3.

### Integrante 3 – `test/pruebas-y-ci` (Issue #3)

**Commit 1** – en `backend/test/api.test.js` agregar pruebas de especialidades (crear → aparece en la lista → actualizar → desactivar). **Commit 2** – pruebas de recepcionistas (crear con cuenta → login con rol `Recepcionista` → desactivar → login responde 401). Ejecutar `npm test` antes de cada commit.

**Commit 3** – crear `.github/workflows/pruebas.yml`:

```yaml
name: Pruebas

on:
  push:
    branches: [main]
  pull_request:

jobs:
  backend:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16
        env:
          POSTGRES_PASSWORD: postgres
          POSTGRES_DB: salud360
        ports: ['5432:5432']
        options: >-
          --health-cmd pg_isready --health-interval 5s
          --health-timeout 5s --health-retries 10
    env:
      DB_USER: postgres
      DB_PASSWORD: postgres
      DB_HOST: localhost
      DB_PORT: 5432
      DB_NAME: salud360
      JWT_SECRET: secreto-solo-para-ci
      TEST_PASSWORD: ${{ secrets.TEST_PASSWORD }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - name: Crear base de datos
        run: psql -h localhost -U postgres -d salud360 -f database/salud360.sql
        env:
          PGPASSWORD: postgres
      - run: npm ci
        working-directory: backend
      - run: npm test
        working-directory: backend

  frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci
        working-directory: frontend
      - run: npx ng build
        working-directory: frontend
      - run: npx ng test --watch=false
        working-directory: frontend
```

El líder crea el secreto en **Settings → Secrets and variables → Actions → New repository secret** con nombre `TEST_PASSWORD` y la contraseña de demostración (así no queda escrita en el repositorio).
`git commit -m "ci: ejecutar pruebas de backend y frontend en GitHub Actions (#3)"`

Evidencia extra: pestaña **Actions** con la ejecución en verde y el check ✔ dentro de los PR.

### Integrante 4 – `docs/manual-y-api` (Issue #4)

- **Commit 1** – `docs/API.md`: tabla de endpoints (método, ruta, descripción, cuerpo, respuesta) tomada de `backend/app.js`.
- **Commit 2** – `docs/MODELO_DATOS.md`: descripción de tablas y un diagrama entidad-relación en Mermaid (GitHub lo dibuja solo):

  ````md
  ```mermaid
  erDiagram
    PERSONA ||--o| USUARIOS : tiene
    USUARIOS ||--o{ ROL_USUARIO : posee
    ROL ||--o{ ROL_USUARIO : asigna
    PERSONA ||--o| PACIENTE : es
    PERSONA ||--o| MEDICO : es
    PERSONA ||--o| RECEPCIONISTA : es
    MEDICO ||--o{ MEDICO_ESPECIALIDAD : tiene
    ESPECIALIDAD ||--o{ MEDICO_ESPECIALIDAD : agrupa
    MEDICO ||--o{ HORARIO_MEDICO : atiende
    MEDICO ||--o{ CITA_MEDICA : atiende
    PACIENTE ||--o{ CITA_MEDICA : solicita
    PACIENTE ||--o{ HISTORIAL_PACIENTE : registra
    CITA_MEDICA ||--o| HISTORIAL_PACIENTE : genera
    HISTORIAL_PACIENTE ||--o{ HISTORIAL_PACIENTE_DIAGNOSTICO : incluye
    DIAGNOSTICO ||--o{ HISTORIAL_PACIENTE_DIAGNOSTICO : clasifica
  ```
  ````
- **Commit 3** – `docs/MANUAL_USUARIO.md`: cómo usar el sistema con cada rol (capturas sin datos sensibles).

---

## Ejercicio 3 – Conflicto controlado en `docs/pruebas/conflicto.md`

Lo hacen dos integrantes (por ejemplo 1 y 3) y conviene **grabarlo en el video**.

### 3.1 Generar el conflicto

Integrante A:

```bash
git switch main && git pull
git switch -c prueba/conflicto-a
# Editar la línea "Horario de atención" de docs/pruebas/conflicto.md:
#   Horario de atención: Lunes a viernes de 07:00 a 19:00
git commit -am "test: horario extendido en archivo de prueba"
git push -u origin prueba/conflicto-a
```

Integrante B (al mismo tiempo, partiendo del mismo `main`):

```bash
git switch main && git pull
git switch -c prueba/conflicto-b
# Editar LA MISMA línea:
#   Horario de atención: Lunes a sábado de 08:00 a 16:00
git commit -am "test: atención los sábados en archivo de prueba"
git push -u origin prueba/conflicto-b
```

A abre su PR y se integra sin problema. Luego B abre su PR: GitHub muestra **"This branch has conflicts that must be resolved"**.

### 3.2 Identificar las modificaciones incompatibles

Integrante B, en su computadora:

```bash
git switch prueba/conflicto-b
git fetch origin
git merge origin/main
# CONFLICT (content): Merge conflict in docs/pruebas/conflicto.md
git status                       # muestra "both modified: docs/pruebas/conflicto.md"
git diff                         # muestra las dos versiones
```

El archivo queda así:

```
<<<<<<< HEAD
Horario de atención: Lunes a sábado de 08:00 a 16:00
=======
Horario de atención: Lunes a viernes de 07:00 a 19:00
>>>>>>> origin/main
```

- Entre `<<<<<<< HEAD` y `=======`: el cambio de B (rama actual).
- Entre `=======` y `>>>>>>> origin/main`: el cambio de A (ya integrado).

### 3.3 Resolver con Git

El equipo decide combinar ambas ideas. Se editan las líneas, se **borran los marcadores** y se deja:

```
Horario de atención: Lunes a viernes de 07:00 a 19:00
Horario de sábados: 08:00 a 16:00
```

```bash
git add docs/pruebas/conflicto.md
git commit                       # Git propone "Merge remote-tracking branch 'origin/main' ..."
git push
git log --oneline --graph -8     # muestra el commit de merge con sus dos padres
```

El PR de B pasa a "able to merge"; el compañero lo revisa, aprueba e integra.

### 3.4 Evidencias

Captura del mensaje de GitHub, de `git status` con el conflicto, del archivo con marcadores, del archivo resuelto, de `git log --graph` y del PR integrado.

### 3.5 ¿Cómo se evitó la pérdida de información?

- Git **no sobrescribe** cambios: detiene el merge y conserva las dos versiones dentro del archivo con marcadores.
- Ninguno de los dos commits originales se borra; ambos siguen en el historial (`git log --all -- docs/pruebas/conflicto.md`).
- La resolución se registra en un **commit de merge** con dos padres, que documenta qué se decidió.
- Se usó `merge` y no `push --force` ni `reset --hard`, que sí pueden destruir historial.
- La protección de `main` obligó a resolver en la rama y a pasar por revisión antes de integrar.
- Si algo sale mal durante la resolución, `git merge --abort` regresa al estado anterior sin perder nada.

---

## Ejercicio 4 (parte 2) – Nueva versión, CHANGELOG y comparación

Cuando los 4 PR estén integrados (integrante 1):

1. **CHANGELOG**: mover lo de `[Sin publicar]` a una nueva sección `## [1.1.0] - AAAA-MM-DD`, con número de issue y PR en cada línea, y actualizar los enlaces del final:
   ```
   [Sin publicar]: https://github.com/USUARIO/Salud360/compare/v1.1.0...HEAD
   [1.1.0]: https://github.com/USUARIO/Salud360/compare/v1.0.0...v1.1.0
   ```
   Hacerlo también en una rama + PR (`chore/release-1.1.0`), para que quede revisado.
2. Actualizar `"version"` en `backend/package.json` y `frontend/package.json` a `1.1.0`.
3. Etiquetar y publicar:
   ```bash
   git switch main && git pull
   git tag -a v1.1.0 -m "Versión 1.1.0: JWT, pruebas con CI y documentación"
   git push origin v1.1.0
   ```
   y crear el *Release* en GitHub con el texto del CHANGELOG.

### Comparar las versiones inicial y final

```bash
git log --oneline v1.0.0..v1.1.0           # commits entre versiones
git diff --stat v1.0.0 v1.1.0              # archivos y líneas cambiadas
git shortlog -sn v1.0.0..v1.1.0            # commits por integrante
git log --merges --oneline v1.0.0..v1.1.0  # PRs integrados
```

En GitHub: `https://github.com/USUARIO/Salud360/compare/v1.0.0...v1.1.0` y **Insights → Contributors**.

Tabla sugerida para el informe:

| Aspecto | v1.0.0 | v1.1.0 |
|---|---|---|
| Seguridad de la API | Endpoints sin autenticación | JWT obligatorio + rutas por rol |
| Instalación | Solo en README | Guía paso a paso con pgAdmin y solución de problemas |
| Pruebas | 9 API + 7 frontend, manuales | Más pruebas + ejecución automática en cada PR |
| Documentación | README | API, modelo de datos, manual de usuario |
| Commits / archivos | (de `git diff --stat`) | |

---

## Video (10 a 15 minutos)

Guion sugerido (cada integrante muestra **su** pantalla y **su** usuario de GitHub):

| Min. | Quién | Contenido |
|---|---|---|
| 0–1 | Todos | Presentación del equipo y del sistema |
| 1–3 | Integrante 1 | Repositorio, estructura, README, .gitignore, commit inicial, tag `v1.0.0`, protección de `main` |
| 3–5 | Integrante 1 | Issues creados, su rama `docs/guia-instalacion` con sus commits y PR, revisión que hizo |
| 5–7 | Integrante 2 | Su rama, commits y PR; revisión que hizo al PR de otro |
| 7–9 | Integrante 3 | Su rama, pruebas, Actions en verde, revisión |
| 9–11 | Integrante 4 | Su rama, documentación, revisión |
| 11–13 | A y B | Conflicto en vivo: generarlo, `git status`, resolver, push, merge |
| 13–15 | Integrante 1 | CHANGELOG, tag `v1.1.0`, release, comparación de versiones, conclusiones |

Antes de grabar: cerrar el archivo `.env`, ocultar tokens/contraseñas y no mostrar datos reales de pacientes.
