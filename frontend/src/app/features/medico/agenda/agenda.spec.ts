import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { AgendaComponent } from './agenda';

describe('AgendaComponent', () => {
  let component: AgendaComponent;
  let fixture: ComponentFixture<AgendaComponent>;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [AgendaComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(AgendaComponent);
    component = fixture.componentInstance;
  });

  it('se crea correctamente', () => {
    expect(component).toBeTruthy();
  });

  it('filtra las citas por la fecha seleccionada', () => {
    component.citasMedicas = [
      { id: 1, fecha: '2026-12-09', hora_inicio: '09:00', hora_fin: '09:30', paciente: 'Ana', estado: 'Agendada' },
      { id: 2, fecha: '2026-12-10', hora_inicio: '10:00', hora_fin: '10:30', paciente: 'Luis', estado: 'Agendada' },
    ];
    component.filtrarCitasPorFecha('2026-12-10');
    expect(component.citasDeHoyFiltradas.map(c => c.id)).toEqual([2]);
    expect(component.citaSeleccionada.id).toBe(2);
  });

  it('genera el mini calendario del mes actual', () => {
    component.generarMiniCalendario();
    const hoy = new Date();
    const diasDelMes = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate();
    expect(component.diasMes.filter(d => d.numero !== null).length).toBe(diasDelMes);
    expect(component.diasMes.filter(d => d.esHoy).length).toBe(1);
  });
});
