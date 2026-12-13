import { ChangeDetectionStrategy, Component, inject, input, model, signal } from '@angular/core';
import { Api } from '../core/api.service';
import { AvatarComponent } from './avatar.component';
import { IconComponent } from './icon.component';

export interface PickedEmployee { id: number; name: string; file_no: string; gender: string; photo_url: string | null; designation?: string; ministry?: string }

/** Autocomplete for selecting an officer (searches name, file no. or IPPIS no.). */
@Component({
  selector: 'app-employee-picker',
  imports: [AvatarComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host { display: block; position: relative; }
    .list { position: absolute; z-index: 30; left: 0; right: 0; top: calc(100% + 6px); background: var(--surface); border: 1px solid var(--border);
      border-radius: 14px; box-shadow: var(--shadow-lg); max-height: 290px; overflow: auto; padding: 6px; animation: pop .25s var(--ease) both; }
    .opt { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 10px; cursor: pointer; }
    .opt:hover { background: var(--green-50); }
    .sel { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface-2); }
    .meta { line-height: 1.25; min-width: 0; flex: 1; }
  `],
  template: `
    @if (value(); as v) {
      <div class="sel">
        <app-avatar [seed]="v.id" [gender]="v.gender" [photo]="v.photo_url" [size]="34" />
        <div class="meta"><div class="strong truncate">{{ v.name }}</div><div class="tiny muted truncate">{{ v.file_no }} · {{ v.designation }}</div></div>
        <button type="button" class="btn ghost sm icon" (click)="value.set(null)" aria-label="Clear"><app-icon name="x" [size]="16" /></button>
      </div>
    } @else {
      <div class="input-icon">
        <app-icon name="search" [size]="16" />
        <input class="input" [placeholder]="placeholder()" [value]="q()" (input)="search($any($event.target).value)" (blur)="hide()" (focus)="q() && (open.set(true))" />
      </div>
      @if (open() && results().length) {
        <div class="list">
          @for (r of results(); track r.id) {
            <div class="opt" (mousedown)="choose(r)">
              <app-avatar [seed]="r.id" [gender]="r.gender" [photo]="r.photo_url" [size]="32" />
              <div class="meta"><div class="strong small truncate">{{ r.name }}</div><div class="tiny muted truncate">{{ r.file_no }} · {{ r.designation }} · {{ r.ministry }}</div></div>
            </div>
          }
        </div>
      }
    }
  `,
})
export class EmployeePickerComponent {
  private api = inject(Api);
  readonly value = model<PickedEmployee | null>(null);
  readonly placeholder = input('Search officer by name, file or IPPIS no.');
  readonly q = signal('');
  readonly results = signal<PickedEmployee[]>([]);
  readonly open = signal(false);
  private timer?: ReturnType<typeof setTimeout>;

  search(q: string): void {
    this.q.set(q);
    clearTimeout(this.timer);
    if (q.trim().length < 2) { this.results.set([]); return; }
    this.timer = setTimeout(async () => {
      const res = await this.api.get<{ data: any[] }>('lookups/employees', { search: q });
      this.results.set(res.data.map((e) => ({
        id: e.id, name: e.full_name, file_no: e.file_no, gender: e.gender, photo_url: e.photo_url,
        designation: e.grade_level?.name, ministry: e.ministry?.acronym,
      })));
      this.open.set(true);
    }, 220);
  }

  choose(r: PickedEmployee): void { this.value.set(r); this.open.set(false); this.q.set(''); }
  hide(): void { setTimeout(() => this.open.set(false), 150); }
}
