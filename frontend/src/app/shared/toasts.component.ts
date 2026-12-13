import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../core/toast.service';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-toasts',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host { position: fixed; right: 20px; bottom: 20px; z-index: 200; display: flex; flex-direction: column; gap: 10px; width: min(380px, calc(100vw - 40px)); }
    .toast { display: flex; gap: 12px; align-items: flex-start; padding: 14px 14px 14px 16px; background: var(--surface); border: 1px solid var(--border);
      border-radius: 14px; box-shadow: var(--shadow-lg); animation: slideInRight .45s var(--ease-spring) both; position: relative; overflow: hidden; }
    .toast::after { content: ''; position: absolute; left: 0; bottom: 0; height: 3px; width: 100%; background: var(--c); transform-origin: left; animation: shrink 4.2s linear both; }
    .ico { color: var(--c); margin-top: 1px; }
    .t { font-weight: 700; font-size: 13.5px; } .d { color: var(--muted); font-size: 12.5px; margin-top: 2px; }
    @keyframes shrink { from { transform: scaleX(1); } to { transform: scaleX(0); } }
  `],
  template: `
    @for (t of toast.toasts(); track t.id) {
      <div class="toast" [style.--c]="t.kind === 'success' ? 'var(--green-600)' : t.kind === 'error' ? 'var(--red)' : 'var(--blue)'" role="status">
        <span class="ico"><app-icon [name]="t.kind === 'success' ? 'check-circle' : t.kind === 'error' ? 'x-circle' : 'info'" [size]="20" /></span>
        <div style="flex:1"><div class="t">{{ t.title }}</div>@if (t.text) {<div class="d">{{ t.text }}</div>}</div>
        <button class="btn ghost sm icon" (click)="toast.dismiss(t.id)" aria-label="Dismiss"><app-icon name="x" [size]="14" /></button>
      </div>
    }
  `,
})
export class ToastsComponent {
  readonly toast = inject(ToastService);
}
