import { citaVencida, puedeRegistrarInasistencia } from './estado-cita';

describe('estado-cita (SC-003)', () => {
  const ahora = new Date('2026-12-13T10:00:00');

  it('una cita que terminó antes de ahora está vencida', () => {
    expect(citaVencida({ fecha: '2026-12-13', hora_fin: '09:30' }, ahora)).toBe(true);
  });

  it('una cita que aún no termina no está vencida', () => {
    expect(citaVencida({ fecha: '2026-12-13', hora_fin: '10:30' }, ahora)).toBe(false);
  });

  it('permite registrar inasistencia solo si está Agendada y vencida', () => {
    expect(puedeRegistrarInasistencia({ estado: 'Agendada', fecha: '2026-12-12', hora_fin: '08:30' }, ahora)).toBe(true);
    expect(puedeRegistrarInasistencia({ estado: 'Agendada', fecha: '2026-12-14', hora_fin: '08:30' }, ahora)).toBe(false);
    expect(puedeRegistrarInasistencia({ estado: 'Finalizada', fecha: '2026-12-12', hora_fin: '08:30' }, ahora)).toBe(false);
    expect(puedeRegistrarInasistencia({ estado: 'No asistió', fecha: '2026-12-12', hora_fin: '08:30' }, ahora)).toBe(false);
  });
});
