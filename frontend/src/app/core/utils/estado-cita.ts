/**
 * Reglas de estado de una cita en el frontend (SC-003).
 * La API aplica las mismas reglas; aquí solo se usan para habilitar botones.
 */
export const ESTADOS_CITA = ['Agendada', 'Finalizada', 'Cancelada', 'No asistió'] as const;

/** Devuelve true cuando la cita ya terminó (fecha + hora_fin anteriores a "ahora"). */
export function citaVencida(cita: { fecha: string; hora_fin: string }, ahora: Date = new Date()): boolean {
  if (!cita?.fecha || !cita?.hora_fin) return false;
  const fin = new Date(`${cita.fecha}T${cita.hora_fin.slice(0, 5)}:00`);
  return fin.getTime() <= ahora.getTime();
}

/** Solo se registra la inasistencia de una cita Agendada que ya terminó. */
export function puedeRegistrarInasistencia(
  cita: { estado: string; fecha: string; hora_fin: string },
  ahora: Date = new Date()
): boolean {
  return cita?.estado === 'Agendada' && citaVencida(cita, ahora);
}
