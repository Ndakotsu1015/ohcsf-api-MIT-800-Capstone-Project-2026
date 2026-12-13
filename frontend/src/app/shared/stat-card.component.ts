import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CountUpDirective } from './count-up.directive';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-stat',
  imports: [CountUpDirective, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host { display: block; }
    .stat { position: relative; overflow: hidden; padding: 18px 20px; height: 100%; }
    .stat::before { content: ''; position: absolute; right: -40px; top: -40px; width: 130px; height: 130px; border-radius: 50%;
      background: radial-gradient(circle, color-mix(in srgb, var(--c) 20%, transparent), transparent 70%); transition: transform .5s var(--ease); }
    .stat:hover::before { transform: scale(1.3); }
    .ico { width: 42px; height: 42px; border-radius: 13px; display: grid; place-items: center; color: var(--c); background: color-mix(in srgb, var(--c) 13%, transparent); }
    .label { color: var(--muted); font-size: 12.5px; font-weight: 600; margin-top: 14px; }
    .value { font-size: 28px; font-weight: 800; letter-spacing: -.03em; margin-top: 2px; font-variant-numeric: tabular-nums; }
    .hint { font-size: 12px; color: var(--muted); margin-top: 4px; }
  `],
  template: `
    <div class="card hover stat" [style.--c]="color()">
      <span class="ico"><app-icon [name]="icon()" [size]="21" /></span>
      <div class="label">{{ label() }}</div>
      <div class="value" [countUp]="value()" [suffix]="suffix()" [decimals]="decimals()"></div>
      @if (hint()) { <div class="hint">{{ hint() }}</div> }
    </div>
  `,
})
export class StatCardComponent {
  readonly label = input.required<string>();
  readonly value = input<number | null | undefined>(0);
  readonly icon = input('users');
  readonly color = input('var(--green-600)');
  readonly hint = input<string>();
  readonly suffix = input('');
  readonly decimals = input(0);
}
