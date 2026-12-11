import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { rolGuard } from './rol.guard';

describe('rolGuard', () => {
  const ejecutar = (...roles: string[]) =>
    TestBed.runInInjectionContext(() => rolGuard(...roles)({} as any, {} as any));

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  it('sin sesión redirige al login', () => {
    const resultado = ejecutar('Admin') as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(resultado)).toBe('/login');
  });

  it('permite el acceso cuando el rol coincide', () => {
    localStorage.setItem('token', 'abc');
    localStorage.setItem('rol', 'Medico');
    expect(ejecutar('Medico')).toBe(true);
  });

  it('bloquea a un rol distinto (recepcionista intentando entrar a admin)', () => {
    localStorage.setItem('token', 'abc');
    localStorage.setItem('rol', 'Recepcionista');
    expect(ejecutar('Admin')).toBeInstanceOf(UrlTree);
  });
});
