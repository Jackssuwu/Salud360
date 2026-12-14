# SC-003 – Registro de inasistencia de pacientes (estado «No asistió»)

| Campo | Valor |
|---|---|
| Línea base afectada | `v2.0.0` (commit `4d352d5`) |
| Solicitante | Recepción / Dirección médica |
| Prioridad | Media-alta |
| Tipo | Mejora funcional (cambio de requisito) |
| Versión destino | `v2.1.0` (cambio MENOR, compatible hacia atrás) |
| Decisión | **Aceptada** |

## Problema
En `v2.0.0` una cita solo puede pasar de `Agendada` a `Finalizada` o `Cancelada`.
Cuando el paciente no se presenta, la cita queda `Agendada` para siempre o se
registra como cancelada o atendida, lo que falsea la agenda, el historial de
atención y las estadísticas.

## Cambio solicitado
Agregar el estado **`No asistió`**, que el médico o la recepcionista registran
solo cuando la hora de fin de la cita ya pasó.

## Criterios de aceptación
1. `PATCH /api/citas/:id/inasistencia` cambia una cita `Agendada` y vencida a `No asistió` (200).
2. Si la cita aún no termina, la API responde 409 y no cambia nada.
3. Si la cita no existe o ya no está `Agendada`, la API responde 404.
4. Una cita `No asistió` no se puede atender, cancelar ni reprogramar.
5. La agenda muestra el botón «No asistió» solo para citas vencidas y permite filtrar por ese estado.
6. Las citas `No asistió` no cuentan en «Citas de hoy» del dashboard.
