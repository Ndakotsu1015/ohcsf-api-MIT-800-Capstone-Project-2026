import { Injectable, signal } from '@angular/core';

export interface Toast { id: number; kind: 'success' | 'error' | 'info'; title: string; text?: string }

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  private seq = 0;

  show(kind: Toast['kind'], title: string, text?: string, ms = 4200): void {
    const t: Toast = { id: ++this.seq, kind, title, text };
    this.toasts.update((list) => [...list, t]);
    setTimeout(() => this.dismiss(t.id), ms);
  }

  success(title: string, text?: string) { this.show('success', title, text); }
  error(title: string, text?: string) { this.show('error', title, text, 6000); }
  info(title: string, text?: string) { this.show('info', title, text); }

  dismiss(id: number): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }
}
