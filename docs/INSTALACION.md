# Guía de instalación de Salud360

Esta guía explica cómo poner en marcha Salud360 en Windows desde cero: crear la base de datos en pgAdmin, configurar y arrancar el backend y el frontend, y resolver los errores más comunes.

## 1. Requisitos

| Programa | Versión | Para qué se usa |
|---|---|---|
| PostgreSQL | 14 o superior | Motor de base de datos |
| pgAdmin 4 | Incluido con PostgreSQL | Administrar la base de datos de forma gráfica |
| Node.js | 22 LTS (o 20.19+) | Ejecutar el backend y el frontend |
| Git | Cualquier versión reciente | Descargar el proyecto y colaborar |
| Visual Studio Code | Recomendado | Editar el código y usar la terminal |

Durante la instalación de PostgreSQL se define la contraseña del usuario administrador `postgres`. Guárdela: se usará en pgAdmin y en el archivo `.env`. **Nunca la escriba en archivos del repositorio.**

Comprobar Node.js y Git en una terminal:

```
node -v
npm -v
git --version
```

## 2. Descargar el proyecto

```
git clone https://github.com/Jackssuwu/Salud360.git
cd Salud360
```

## 3. Crear la base de datos en pgAdmin

### 3.1 Conectarse al servidor

1. Abrir **pgAdmin 4**.
2. Si pide una **master password**, escribir una propia de pgAdmin (solo protege las contraseñas que pgAdmin guarda).
3. En el panel izquierdo, desplegar **Servers → PostgreSQL** y escribir la contraseña del usuario `postgres`. Marcar **Save Password**.

Si `Servers` aparece vacío pero PostgreSQL está instalado: clic derecho en **Servers → Register → Server…**

| Pestaña | Campo | Valor |
|---|---|---|
| General | Name | `Local` |
| Connection | Host name/address | `localhost` |
| Connection | Port | `5432` |
| Connection | Maintenance database | `postgres` |
| Connection | Username | `postgres` |
| Connection | Password | contraseña de `postgres` (marcar **Save password**) |

### 3.2 Crear la base `salud360`

1. Clic derecho en **Databases → Create → Database…**
2. **Database:** `salud360` (en minúsculas, sin espacios). **Owner:** `postgres`.
3. Pulsar **Save**.

Alternativa con SQL (Query Tool sobre la base `postgres`):

```sql
CREATE DATABASE salud360;
```

### 3.3 Cargar tablas, datos y triggers

1. Clic derecho sobre **salud360 → Query Tool**. El título de la pestaña debe decir `salud360/postgres@...`.
2. Pulsar el icono de **carpeta (Open File)** y abrir `database/salud360.sql`.
3. Pulsar **Execute (▶)** o **F5**. Debe aparecer *Query returned successfully*.

El script es re-ejecutable: borra y vuelve a crear todas las tablas. Úselo para dejar la base como nueva.

### 3.4 Verificar

1. Desplegar **salud360 → Schemas → public → Tables** (clic derecho → **Refresh** si no aparecen).
2. Deben existir **14 tablas**: `cita_medica`, `diagnostico`, `especialidad`, `historial_paciente`, `historial_paciente_diagnostico`, `horario_medico`, `medico`, `medico_especialidad`, `paciente`, `persona`, `recepcionista`, `rol`, `rol_usuario`, `usuarios`.
3. Clic derecho en `persona` → **View/Edit Data → All Rows**: deben verse 15 registros.

## 4. Configurar el backend

1. Abrir la carpeta `Salud360` en VS Code (**File → Open Folder**) y una terminal (**Terminal → New Terminal**).
2. Crear el archivo de configuración a partir de la plantilla:

   ```
   cd backend
   copy .env.example .env
   ```

3. Abrir `backend/.env` y completar los valores (ejemplo; use su propia contraseña):

   ```
   DB_USER=postgres
   DB_PASSWORD=contraseña_de_postgres
   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=salud360
   PORT=3000
   JWT_SECRET=una_cadena_larga_y_secreta
   TEST_PASSWORD=contraseña_de_las_cuentas_de_prueba
   ```

El archivo `.env` está en `.gitignore` y **no se sube** a GitHub. Antes de cada commit, `git status` no debe mostrarlo.

## 5. Arrancar el sistema

Se necesitan **dos terminales** abiertas al mismo tiempo (botón **+** del panel de terminal en VS Code).

**Terminal 1 – backend**

```
cd backend
npm install
npm start
```

Debe mostrar `Servidor Salud360 corriendo en http://localhost:3000`. Comprobación: abrir <http://localhost:3000/api/health>, que debe responder `{"estado":"ok","baseDeDatos":"conectada"}`.

**Terminal 2 – frontend**

```
cd frontend
npm install
npm start
```

Cuando aparezca `Local: http://localhost:4200/`, abrir esa dirección en el navegador.

**Cuentas de prueba** (la contraseña se comparte en privado dentro del equipo):

| Rol | Correo |
|---|---|
| Admin | `admin@salud360.com` |
| Médico | `lgomez@salud360.com` |
| Recepcionista | `mruiz@salud360.com` |

**Uso diario:** con la base ya creada, solo hace falta `npm start` en `backend` y en `frontend`, cada uno en su terminal.

**Pruebas:** `npm test` en `backend` (requiere `TEST_PASSWORD` en `.env`) y `npx ng test --watch=false` en `frontend`.

## 6. Problemas frecuentes

### Base de datos y backend

| Síntoma | Causa | Solución |
|---|---|---|
| `password authentication failed for user "postgres"` | La contraseña de `.env` o de pgAdmin no es la de PostgreSQL | Usar la contraseña definida al instalar PostgreSQL (no la master password de pgAdmin) |
| `database "salud360" does not exist` | No se creó la base o el nombre está mal escrito | Repetir el paso 3.2 y revisar `DB_NAME` |
| `Faltan variables de entorno: ...` | El archivo quedó como `.env.txt` o `.env.example` | En el Explorador activar *Ver → Extensiones de nombre de archivo* y renombrarlo a `.env` |
| `ECONNREFUSED 127.0.0.1:5432` | El servicio de PostgreSQL está detenido | Abrir `services.msc` e iniciar *postgresql-x64-XX* |
| PostgreSQL usa otro puerto (5433) | Hay otra instalación ocupando el 5432 | Ver el puerto en pgAdmin (servidor → Properties → Connection) y cambiar `DB_PORT` |
| Las tablas quedaron en la base `postgres` | Se abrió el Query Tool sobre la base equivocada | Repetir el paso 3.3 sobre `salud360` |
| `syntax error at or near "\"` | Se ejecutó otro archivo (volcado antiguo) | Ejecutar `database/salud360.sql` |
| "Credenciales incorrectas" al iniciar sesión | Contraseña mal escrita o base sin recargar | Revisar mayúsculas y símbolos; volver a ejecutar `salud360.sql` |

### Node.js y frontend

| Síntoma | Solución |
|---|---|
| `npm` o `ng` no se reconoce | Instalar Node.js 22 LTS y reabrir VS Code |
| PowerShell: "la ejecución de scripts está deshabilitada" | Usar CMD o ejecutar `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| `EADDRINUSE :3000` o `:4200` | Ya hay otra instancia corriendo; cerrarla |
| La página se ve sin estilos | Bootstrap se carga desde internet; revisar la conexión |

### Git y GitHub

| Síntoma | Solución |
|---|---|
| `remote: Repository not found` al hacer `git push` | Verificar que el repositorio exista con ese nombre exacto en GitHub y borrar la cuenta guardada en **Administrador de credenciales → Credenciales de Windows → `git:https://github.com`**; repetir el push iniciando sesión con la cuenta correcta |
| `error: remote origin already exists` | Cambiar la dirección con `git remote set-url origin https://github.com/USUARIO/Salud360.git` |
| Los commits aparecen con otro nombre | `git config --global user.name "Nombre"` y `git config --global user.email "correo@github"`; corregir el último commit con `git commit --amend --reset-author --no-edit` |
