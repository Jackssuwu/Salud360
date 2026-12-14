# Documentación de la API REST – Salud360

API desarrollada con **Node.js + Express 5** sobre **PostgreSQL**. El código está en `backend/app.js`.

- **URL base (local):** `http://localhost:3000/api`
- **Formato:** JSON en peticiones y respuestas (`Content-Type: application/json`).
- **Fechas:** `YYYY-MM-DD` · **Horas:** `HH:MM`.

## Códigos de respuesta

| Código | Significado |
|---|---|
| 200 | Operación correcta |
| 201 | Registro creado |
| 400 | Datos inválidos o regla de negocio incumplida (por ejemplo, choque de citas detectado por un trigger) |
| 401 | Credenciales incorrectas |
| 404 | Registro no encontrado |
| 409 | Registro duplicado (cédula, correo, licencia…) o relacionado con otros datos |
| 500 | Error interno del servidor |
| 503 | Sin conexión con la base de datos (`/api/health`) |

Todos los errores devuelven `{ "error": "mensaje" }`.

## Autenticación

| Método | Ruta | Cuerpo | Respuesta |
|---|---|---|---|
| POST | `/auth/login` | `{ correo, contrasena }` (correo o nombre de usuario) | `{ mensaje, token, usuario: { id_usuario, correo_electronico, rol_usuario } }` |

El token es un JWT firmado con `JWT_SECRET` y válido por 2 horas. El rol puede ser `Admin`, `Medico` o `Recepcionista`.

## Pacientes

| Método | Ruta | Descripción | Cuerpo |
|---|---|---|---|
| GET | `/pacientes` | Lista todos los pacientes | – |
| GET | `/pacientes/cedula/:cedula` | Busca un paciente por cédula | – |
| GET | `/pacientes/:id` | Obtiene un paciente por id | – |
| POST | `/pacientes` | Registra un paciente (201) | `{ cedula, nombres, apellidos, telefono, correo, direccion, fecha_nacimiento, sexo }` |
| PUT | `/pacientes/:id` | Actualiza un paciente | mismos campos + `estado` |
| PATCH | `/pacientes/:id/desactivar` | Desactiva un paciente (falla si tiene citas futuras) | – |

## Especialidades y diagnósticos

| Método | Ruta | Descripción | Cuerpo |
|---|---|---|---|
| GET | `/especialidades` | Lista las especialidades | – |
| POST | `/especialidades` | Crea una especialidad (201) | `{ nombre, descripcion, estado }` |
| PUT | `/especialidades/:id` | Actualiza una especialidad | `{ nombre, descripcion, estado }` |
| PATCH | `/especialidades/:id/desactivar` | Desactiva una especialidad | – |
| GET | `/diagnosticos` | Catálogo de diagnósticos CIE-10 | – |

## Médicos y horarios

| Método | Ruta | Descripción | Cuerpo |
|---|---|---|---|
| GET | `/medicos` | Lista los médicos con sus especialidades | – |
| GET | `/medicos/especialidad/:id` | Médicos activos de una especialidad | – |
| GET | `/medicos/:id/horarios` | Horario de atención del médico | – |
| POST | `/medicos` | Registra médico y su cuenta de acceso (201) | `{ cedula, nombres, apellidos, telefono, correo_electronico, contrasena, numero_licencia, especialidades: [id], estado }` |
| PUT | `/medicos/:id` | Actualiza datos y especialidades | `{ nombres, apellidos, telefono, correo_electronico, numero_licencia, especialidades, estado }` |
| PATCH | `/medicos/:id/desactivar` | Desactiva médico y su cuenta (falla si tiene citas futuras) | – |
| POST | `/medicos/:id/horarios` | Reemplaza el horario semanal | `{ horarios: [{ dia_semana, hora_inicio, hora_fin, duracion_cita }] }` |
| GET | `/medico/perfil/:id_usuario` | Perfil del médico que inició sesión | – |

`dia_semana` va de 1 (lunes) a 7 (domingo). La API rechaza bloques del mismo día que se superponen.

## Citas médicas

| Método | Ruta | Descripción | Cuerpo |
|---|---|---|---|
| GET | `/citas` | Lista todas las citas | – |
| GET | `/citas/hoy` | Citas del día | – |
| GET | `/medico/citas` | Todas las citas, de la más reciente a la más antigua | – |
| GET | `/medico/citas/:idUsuario` | Citas del médico; `?todas=true` incluye finalizadas, canceladas y no asistidas | – |
| POST | `/citas` | Agenda una cita (201) | `{ id_paciente, id_medico, id_especialidad, fecha, hora_inicio, hora_fin, motivo, observaciones }` |
| PUT | `/citas/:id` | Reprograma una cita agendada | `{ fecha, hora_inicio, hora_fin }` |
| PATCH | `/citas/:id/atender` | Marca la cita como `Finalizada` | – |
| PATCH | `/citas/:id/cancelar` | Marca la cita como `Cancelada` | – |
| PATCH | `/citas/:id/inasistencia` | Marca la cita como `No asistió`. 409 si la cita aún no termina; 404 si no existe o ya no está agendada (SC-003) | – |

Al crear o reprogramar una cita, la base de datos valida que el médico atienda esa especialidad, que la hora esté dentro de su jornada y que ni el médico ni el paciente tengan otra cita a la misma hora.

## Historial clínico

| Método | Ruta | Descripción | Cuerpo |
|---|---|---|---|
| GET | `/historiales` | Lista los historiales con paciente, médico y diagnósticos | – |
| POST | `/historial` | Registra un historial (201) | ver campos abajo |
| PUT | `/historial/:id` | Actualiza un historial y sus diagnósticos | ver campos abajo |
| DELETE | `/historial/:id` o `/historiales/:id` | Elimina un historial | – |

Campos: `id_paciente, id_medico, id_especialidad, id_cita, estatura` (metros), `peso` (kg), `tipo_sangre, presion_arterial, frec_cardiaca, temperatura, saturacion, motivo, antecedentes, observaciones, plan_tratamiento, diagnosticos: [id_diagnostico]`. El IMC lo calcula la base de datos.

## Recepcionistas

| Método | Ruta | Descripción | Cuerpo |
|---|---|---|---|
| GET | `/recepcionistas` | Lista las recepcionistas | – |
| POST | `/recepcionistas` | Registra recepcionista y su cuenta (201) | `{ cedula, nombres, apellidos, telefono, correo, contrasena, estado }` |
| PUT | `/recepcionistas/:id` | Actualiza datos | `{ nombres, apellidos, telefono, correo, estado }` |
| PATCH | `/recepcionistas/:id/desactivar` | Desactiva recepcionista y su cuenta | – |
| GET | `/recepcionista/perfil/:idUsuario` | Perfil de la recepcionista que inició sesión | – |

## Panel y estado del servicio

| Método | Ruta | Respuesta |
|---|---|---|
| GET | `/dashboard/estadisticas` | `{ pacientesAtendidos, citasHoy, especialidades }` |
| GET | `/dashboard/actividad-reciente` | Últimas 5 citas creadas: `[{ descripcion, tiempo }]` |
| GET | `/health` | `{ estado: "ok", baseDeDatos: "conectada" }` o 503 |

## Ejemplo de uso

```bash
curl http://localhost:3000/api/health

curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"correo":"admin@salud360.com","contrasena":"<su contraseña>"}'
```

> No escriba contraseñas reales ni tokens en este archivo ni en capturas.
