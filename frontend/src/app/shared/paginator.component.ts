import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { IconComponent } from './icon.component';
import { Paginated } from '../core/models';

@Component({
  selector: 'app-paginator',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host { display: flex; align-items: center; gap: 8px; padding: 14px 20px; border-top: 1px solid var(--border); flex-wrap: wrap; }
    .pages { display: flex; gap: 4px; margin-left: auto; }
    button { min-width: 34px; height: 34px; border-radius: 10px; border: 1px solid transparent; background: none; color: var(--text-2);
      font-weight: 650; font-size: 13px; cursor: pointer; display: grid; place-items: center; transition: all .2s var(--ease); }
    button:hover:not(:disabled) { background: var(--surface-2); border-color: var(--border); }
    button.on { background: var(--green-600); color: #fff; box-shadow: 0 4px 12px -4px var(--green-600); }
    button:disabled { opacity: .35; cursor: default; }
  `],
  template: `
    @if (page(); as p) {
      <span class="muted small">Showing <b>{{ p.from ?? 0 }}–{{ p.to ?? 0 }}</b> of <b>{{ p.total.toLocaleString() }}</b></span>
      <div class="pages">
        <button [disabled]="p.current_page <= 1" (click)="go.emit(p.current_page - 1)" aria-label="Previous"><app-icon name="chevron-left" [size]="16" /></button>
        @for (n of pages(); track $index) {
          @if (n === 0) { <button disabled>…</button> }
          @else { <button [class.on]="n === p.current_page" (click)="go.emit(n)">{{ n }}</button> }
        }
        <button [disabled]="p.current_page >= p.last_page" (click)="go.emit(p.current_page + 1)" aria-label="Next"><app-icon name="chevron-right" [size]="16" /></button>
      </div>
    }
  `,
})
export class PaginatorComponent {
  readonly page = input<Paginated<unknown> | null>(null);
  readonly go = output<number>();
  readonly pages = computed(() => {
    const p = this.page();
    if (!p) return [];
    const { current_page: c, last_page: l } = p;
    const set = new Set([1, l, c, c - 1, c + 1, c - 2, c + 2].filter((n) => n >= 1 && n <= l));
    const sorted = [...set].sort((a, b) => a - b);
    const out: number[] = [];
    sorted.forEach((n, i) => { if (i && n - sorted[i - 1] > 1) out.push(0); out.push(n); });
    return out;
  });
}
