import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { HistorialMedicoComponent } from './historial';

describe('HistorialMedicoComponent', () => {
  let component: HistorialMedicoComponent;
  let fixture: ComponentFixture<HistorialMedicoComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HistorialMedicoComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(HistorialMedicoComponent);
    component = fixture.componentInstance;
  });

  it('se crea correctamente', () => {
    expect(component).toBeTruthy();
  });

  it('al editar conserva los diagnósticos registrados', () => {
    component.cie10Disponibles = [
      { id_diagnostico: 1, codigo: 'I10X', nombre: 'Hipertensión', seleccionado: false },
      { id_diagnostico: 3, codigo: 'J00X', nombre: 'Resfriado', seleccionado: false },
    ];
    component.prepararEdicion({ id: 7, paciente: 'Ana', diagnosticos_ids: [3] });
    expect(component.nuevoHistorial.diagnosticos.map(d => d.codigo)).toEqual(['J00X']);
  });

  it('filtra historiales por texto y pagina los resultados', () => {
    component.historiales = Array.from({ length: 7 }, (_, i) => ({ id: i + 1, paciente: i < 6 ? 'Ana' : 'Luis' }));
    component.filtroTexto = 'ana';
    expect(component.historialesFiltrados.length).toBe(6);
    expect(component.historialesPaginados.length).toBe(5);
    expect(component.totalPaginas).toBe(2);
  });
});
