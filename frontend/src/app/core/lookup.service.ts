import { inject, Injectable, signal } from '@angular/core';
import { Api } from './api.service';
import { Lookups, Ref } from './models';

/** Reference lists for dropdowns, loaded once per session. */
@Injectable({ providedIn: 'root' })
export class LookupService {
  private api = inject(Api);
  readonly data = signal<Lookups | null>(null);
  private loading?: Promise<Lookups>;
  private cache = new Map<string, Ref[]>();

  load(): Promise<Lookups> {
    if (this.data()) return Promise.resolve(this.data()!);
    this.loading ??= this.api.get<Lookups>('lookups').then((d) => { this.data.set(d); return d; });
    return this.loading;
  }

  private async list(kind: string, key: string, id: number | null | undefined): Promise<Ref[]> {
    if (!id) return [];
    const k = `${kind}:${id}`;
    if (!this.cache.has(k)) {
      const res = await this.api.get<{ data: Ref[] }>(`lookups/${kind}`, { [key]: id });
      this.cache.set(k, res.data);
    }
    return this.cache.get(k)!;
  }

  lgas(stateId?: number | null) { return this.list('lgas', 'state_id', stateId); }
  departments(ministryId?: number | null) { return this.list('departments', 'ministry_id', ministryId); }
  units(departmentId?: number | null) { return this.list('units', 'department_id', departmentId); }

  invalidate(): void {
    this.data.set(null);
    this.loading = undefined;
    this.cache.clear();
  }
}
