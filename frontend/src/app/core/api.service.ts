import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export type Query = Record<string, string | number | boolean | null | undefined>;

/** Thin promise-based wrapper around HttpClient for the Laravel API (proxied at /api). */
@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);
  readonly base = '/api';

  private params(q?: Query): HttpParams {
    let p = new HttpParams();
    for (const [k, v] of Object.entries(q ?? {})) {
      if (v !== null && v !== undefined && v !== '') p = p.set(k, String(v));
    }
    return p;
  }

  get<T>(url: string, query?: Query): Promise<T> {
    return firstValueFrom(this.http.get<T>(`${this.base}/${url}`, { params: this.params(query) }));
  }

  post<T>(url: string, body: unknown = {}): Promise<T> {
    return firstValueFrom(this.http.post<T>(`${this.base}/${url}`, body));
  }

  put<T>(url: string, body: unknown): Promise<T> {
    return firstValueFrom(this.http.put<T>(`${this.base}/${url}`, body));
  }

  patch<T>(url: string, body: unknown): Promise<T> {
    return firstValueFrom(this.http.patch<T>(`${this.base}/${url}`, body));
  }

  delete<T>(url: string): Promise<T> {
    return firstValueFrom(this.http.delete<T>(`${this.base}/${url}`));
  }

  /** Download a file (e.g. CSV export) with the auth header attached by the interceptor. */
  async download(url: string, query: Query, filename: string): Promise<void> {
    const blob = await firstValueFrom(this.http.get(`${this.base}/${url}`, { params: this.params(query), responseType: 'blob' }));
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  }
}

/** Pull a human-readable message out of a Laravel error response. */
export function errorMessage(err: any): string {
  const e = err?.error;
  if (e?.errors) return Object.values(e.errors as Record<string, string[]>)[0]?.[0] ?? e.message;
  return e?.message ?? err?.message ?? 'Something went wrong. Please try again.';
}

export function fieldErrors(err: any): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries((err?.error?.errors ?? {}) as Record<string, string[]>)) out[k] = v[0];
  return out;
}
