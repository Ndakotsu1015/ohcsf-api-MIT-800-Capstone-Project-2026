import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly theme = signal<'light' | 'dark'>((localStorage.getItem('ohcsf.theme') as 'light' | 'dark') ?? 'light');

  constructor() { this.apply(); }

  toggle(): void {
    this.theme.update((t) => (t === 'light' ? 'dark' : 'light'));
    localStorage.setItem('ohcsf.theme', this.theme());
    this.apply();
  }

  private apply(): void {
    document.documentElement.dataset['theme'] = this.theme();
  }
}
