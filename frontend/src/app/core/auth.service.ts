import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from './api.service';
import { User } from './models';

const TOKEN_KEY = 'ohcsf.token';

@Injectable({ providedIn: 'root' })
export class Auth {
  private api = inject(Api);
  private router = inject(Router);

  readonly token = signal<string | null>(localStorage.getItem(TOKEN_KEY));
  readonly user = signal<User | null>(null);
  readonly isLoggedIn = computed(() => !!this.token());
  readonly canApprove = computed(() => !!this.user()?.can_approve);
  readonly isAdmin = computed(() => this.user()?.role === 'super_admin');
  readonly canManageStaff = computed(() => ['super_admin', 'hr_officer'].includes(this.user()?.role ?? ''));
  readonly firstName = computed(() => this.user()?.employee?.first_name ?? this.user()?.name.split(' ').slice(-2, -1)[0] ?? '');

  async login(email: string, password: string): Promise<void> {
    const res = await this.api.post<{ token: string; user: User }>('auth/login', { email, password });
    localStorage.setItem(TOKEN_KEY, res.token);
    this.token.set(res.token);
    this.user.set(res.user);
  }

  /** Restore the session on page refresh. */
  async restore(): Promise<boolean> {
    if (!this.token()) return false;
    if (this.user()) return true;
    try {
      const res = await this.api.get<{ user: User }>('auth/me');
      this.user.set(res.user);
      return true;
    } catch {
      this.clear();
      return false;
    }
  }

  async logout(): Promise<void> {
    try { await this.api.post('auth/logout'); } catch { /* token may already be invalid */ }
    this.clear();
    this.router.navigateByUrl('/login');
  }

  clear(): void {
    localStorage.removeItem(TOKEN_KEY);
    this.token.set(null);
    this.user.set(null);
  }

  hasRole(...roles: User['role'][]): boolean {
    const r = this.user()?.role;
    return !!r && roles.includes(r);
  }
}
