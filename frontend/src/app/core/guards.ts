import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth } from './auth.service';
import { User } from './models';

export const authGuard: CanActivateFn = async () => {
  const auth = inject(Auth);
  const router = inject(Router);
  return (await auth.restore()) || router.createUrlTree(['/login']);
};

export const guestGuard: CanActivateFn = async () => {
  const auth = inject(Auth);
  const router = inject(Router);
  return !(await auth.restore()) || router.createUrlTree(['/dashboard']);
};

export const roleGuard = (...roles: User['role'][]): CanActivateFn => () => {
  const auth = inject(Auth);
  return auth.hasRole(...roles) || inject(Router).createUrlTree(['/dashboard']);
};
