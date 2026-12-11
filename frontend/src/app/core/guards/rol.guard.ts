import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

/**
 * Permite entrar a una ruta solo si hay sesión iniciada y el rol del usuario
 * coincide con alguno de los indicados (Issue #2). En otro caso redirige al login.
 *
 * Uso en app.routes.ts:  canActivate: [rolGuard('Admin')]
 */
export const rolGuard = (...roles: string[]): CanActivateFn => () => {
  const router = inject(Router);
  const token = localStorage.getItem('token');
  const rol = localStorage.getItem('rol') || '';
  return token && roles.includes(rol) ? true : router.parseUrl('/login');
};
