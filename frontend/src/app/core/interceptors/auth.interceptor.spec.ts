import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => backend.verify());

  it('agrega el encabezado Authorization cuando hay token', () => {
    localStorage.setItem('token', 'abc123');
    http.get('/api/pacientes').subscribe();
    const req = backend.expectOne('/api/pacientes');
    expect(req.request.headers.get('Authorization')).toBe('Bearer abc123');
    req.flush([]);
  });

  it('no agrega el encabezado si no hay sesión', () => {
    http.get('/api/health').subscribe();
    const req = backend.expectOne('/api/health');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });

  it('ante un 401 cierra la sesión y vuelve al login', () => {
    localStorage.setItem('token', 'vencido');
    const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    http.get('/api/citas').subscribe({ error: () => {} });
    backend.expectOne('/api/citas').flush({ error: 'Sesión expirada' }, { status: 401, statusText: 'Unauthorized' });
    expect(localStorage.getItem('token')).toBeNull();
    expect(navegar).toHaveBeenCalledWith(['/login']);
  });
});
