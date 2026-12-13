import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IconComponent } from './icon.component';

/** Centred dialog (or right-side drawer with [drawer]="true"). Content projected; footer via [footer] slot. */
@Component({
  selector: 'app-modal',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'close.emit()' },
  styles: [`
    .backdrop { position: fixed; inset: 0; z-index: 90; background: rgba(0, 25, 16, .45); backdrop-filter: blur(4px);
      display: grid; place-items: center; padding: 20px; animation: backdrop .25s ease both; }
    .dialog { width: 100%; max-height: calc(100vh - 40px); display: flex; flex-direction: column; background: var(--surface);
      border-radius: var(--radius-lg); box-shadow: var(--shadow-lg); animation: pop .35s var(--ease-spring) both; overflow: hidden; }
    .backdrop.drawer { place-items: stretch end; padding: 0; }
    .backdrop.drawer .dialog { height: 100vh; max-height: none; border-radius: 0; animation: drawer .4s var(--ease) both; }
    header { display: flex; align-items: flex-start; gap: 12px; padding: 20px 22px 14px; border-bottom: 1px solid var(--border); }
    header .ico { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; background: var(--green-50); color: var(--green-600); flex: none; }
    header h3 { font-size: 17px; font-weight: 750; }
    header p { color: var(--muted); font-size: 12.5px; margin-top: 2px; }
    .body { padding: 20px 22px; overflow: auto; flex: 1; }
    footer { display: flex; gap: 10px; justify-content: flex-end; padding: 14px 22px; border-top: 1px solid var(--border); background: var(--surface-2); }
    footer:empty { display: none; }
  `],
  template: `
    <div class="backdrop" [class.drawer]="drawer()" (click)="close.emit()">
      <div class="dialog" [style.max-width.px]="width()" (click)="$event.stopPropagation()" role="dialog" aria-modal="true">
        <header>
          @if (icon()) { <span class="ico"><app-icon [name]="icon()!" [size]="20" /></span> }
          <div style="flex:1;min-width:0"><h3>{{ title() }}</h3>@if (subtitle()) {<p>{{ subtitle() }}</p>}</div>
          <button class="btn ghost sm icon" (click)="close.emit()" aria-label="Close"><app-icon name="x" /></button>
        </header>
        <div class="body"><ng-content /></div>
        <footer><ng-content select="[footer]" /></footer>
      </div>
    </div>
  `,
})
export class ModalComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
  readonly icon = input<string>();
  readonly width = input(560);
  readonly drawer = input(false);
  readonly close = output<void>();
}
