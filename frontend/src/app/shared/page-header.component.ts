import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-page-header',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host { display: flex; align-items: center; gap: 16px; margin-bottom: 24px; flex-wrap: wrap; animation: fadeUp .5s var(--ease) both; }
    .ico { width: 48px; height: 48px; border-radius: 15px; display: grid; place-items: center; color: #fff; flex: none;
      background: linear-gradient(135deg, var(--green-500), var(--green-800)); box-shadow: 0 10px 22px -10px var(--green-600); }
    h1 { font-size: 24px; font-weight: 800; letter-spacing: -.02em; }
    p { color: var(--muted); font-size: 13.5px; margin-top: 2px; }
    .actions { margin-left: auto; display: flex; gap: 10px; flex-wrap: wrap; }
  `],
  template: `
    @if (icon()) { <span class="ico"><app-icon [name]="icon()!" [size]="22" /></span> }
    <div><h1>{{ title() }}</h1>@if (subtitle()) {<p>{{ subtitle() }}</p>}</div>
    <div class="actions"><ng-content /></div>
  `,
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
  readonly icon = input<string>();
}
