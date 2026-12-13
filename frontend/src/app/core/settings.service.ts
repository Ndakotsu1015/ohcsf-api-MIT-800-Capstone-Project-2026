import { inject, Injectable, signal } from '@angular/core';
import { Api } from './api.service';
import { Settings } from './models';

/** System settings (organisation name, letter signatory, reporting window...). */
@Injectable({ providedIn: 'root' })
export class SettingsService {
  private api = inject(Api);
  readonly values = signal<Settings>({});
  private loaded?: Promise<Settings>;

  load(force = false): Promise<Settings> {
    if (!this.loaded || force) {
      this.loaded = this.api.get<{ data: Settings }>('settings').then((r) => { this.values.set(r.data); return r.data; });
      this.loaded.catch(() => (this.loaded = undefined));
    }
    return this.loaded;
  }

  get(key: string, fallback = ''): string {
    return this.values()[key] ?? fallback;
  }
}
