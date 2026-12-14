# Modelo de datos – Salud360

Base de datos **PostgreSQL 14+**. El script completo (tablas, datos de prueba y triggers) está en `database/salud360.sql`.

## Diagrama entidad-relación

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
  ESPECIALIDAD ||--o{ CITA_MEDICA : clasifica
  PACIENTE ||--o{ HISTORIAL_PACIENTE : registra
  MEDICO ||--o{ HISTORIAL_PACIENTE : elabora
  CITA_MEDICA ||--o| HISTORIAL_PACIENTE : genera
  HISTORIAL_PACIENTE ||--o{ HISTORIAL_PACIENTE_DIAGNOSTICO : incluye
  DIAGNOSTICO ||--o{ HISTORIAL_PACIENTE_DIAGNOSTICO : clasifica
```

## Tablas

| Tabla | Descripción | Campos principales |
|---|---|---|
| `persona` | Datos comunes de pacientes, médicos y recepcionistas | `cedula` (única, 10 dígitos), `nombres`, `apellidos`, `correo` (único), `telefono`, `direccion`, `estado` |
| `usuarios` | Cuenta de acceso de una persona | `usuario` (único), `password` (hash bcrypt), `id_persona`, `estado` |
| `rol` | Roles del sistema | `nombre`: `Admin`, `Medico`, `Recepcionista` |
| `rol_usuario` | Relación usuario–rol | `id_rol`, `id_usuarios` (par único) |
| `paciente` | Datos clínicos básicos del paciente | `id_persona`, `sexo` (`M`/`F`), `fecha_nacimiento`, `estado` |
| `medico` | Médicos de la clínica | `id_persona`, `numero_licencia` (único), `estado` |
| `recepcionista` | Personal de recepción | `id_persona`, `estado` |
| `especialidad` | Especialidades médicas | `nombre` (único), `descripcion`, `estado` |
| `medico_especialidad` | Especialidades de cada médico | `id_medico`, `id_especialidad` (par único) |
| `horario_medico` | Jornada semanal del médico | `dia_semana` (1 = lunes … 7), `hora_inicio`, `hora_fin`, `duracion_cita` (min) |
| `cita_medica` | Citas agendadas | `id_medico`, `id_paciente`, `id_especialidad`, `fecha`, `hora_inicio`, `hora_fin`, `motivo`, `estado`, `creado_en` |
| `historial_paciente` | Historial clínico de una consulta | signos vitales, `estatura` (m), `peso` (kg), `imc` (calculado), `motivo_consulta`, `plan_tratamiento`, `id_cita` |
| `diagnostico` | Catálogo CIE-10 | `codigo` (único), descripción |
| `historial_paciente_diagnostico` | Diagnósticos de cada historial | `id_historial`, `id_diagnostico` (clave compuesta) |

## Restricciones importantes

- `cita_medica.estado` solo admite `Agendada`, `Finalizada`, `Cancelada` o `No asistió` (SC-003).

### Estados de una cita (SC-003)

```mermaid
stateDiagram-v2
  [*] --> Agendada : POST /citas
  Agendada --> Agendada : PUT /citas/:id (reprogramar)
  Agendada --> Finalizada : PATCH atender / historial
  Agendada --> Cancelada : PATCH cancelar
  Agendada --> NoAsistio : PATCH inasistencia (solo si la cita ya terminó)
  Finalizada --> [*]
  Cancelada --> [*]
  NoAsistio --> [*]
```

Los estados `Finalizada`, `Cancelada` y `No asistió` son finales: la cita ya no se puede modificar.
- En citas y horarios, `hora_inicio` debe ser menor que `hora_fin`.
- `historial_paciente.imc` es una columna generada: `peso / (estatura * estatura)`.
- `estatura` debe estar entre 0 y 3 metros; `saturacion_o2` entre 0 y 100.

## Reglas de negocio (triggers)

| Trigger | Tabla | Regla |
|---|---|---|
| `trg_valida_cedula` | `persona` | La cédula debe tener exactamente 10 dígitos |
| `trg_valida_fecha_nacimiento` | `paciente` | La fecha de nacimiento no puede ser futura |
| `trg_baja_medico` | `medico` | No se desactiva un médico con citas futuras agendadas |
| `trg_baja_paciente` | `paciente` | No se desactiva un paciente con citas futuras agendadas |
| `trg_cita_1_especialidad` | `cita_medica` | El médico debe estar activo y pertenecer a la especialidad de la cita |
| `trg_cita_2_horario` | `cita_medica` | La cita debe estar dentro de la jornada del médico |
| `trg_cita_3_choque_medico` | `cita_medica` | El médico no puede tener dos citas que se crucen |
| `trg_cita_4_choque_paciente` | `cita_medica` | El paciente no puede tener dos citas que se crucen |

Los triggers de citas solo validan cuando la cita queda `Agendada` y cambia su fecha, hora, médico, paciente o especialidad; así se puede finalizar o cancelar una cita aunque luego cambie el horario del médico. Los mensajes de error de los triggers llegan al usuario como respuesta 400 de la API.
