import { Directive, ElementRef, effect, inject, input } from '@angular/core';

/** Animates a number from 0 to the bound value with an ease-out curve. */
@Directive({ selector: '[countUp]' })
export class CountUpDirective {
  private el = inject(ElementRef<HTMLElement>);
  readonly countUp = input<number | null | undefined>(0);
  readonly decimals = input(0);
  readonly suffix = input('');
  readonly duration = input(1400);

  constructor() {
    effect(() => {
      const target = Number(this.countUp() ?? 0);
      const start = performance.now();
      const fmt = new Intl.NumberFormat('en-NG', { minimumFractionDigits: this.decimals(), maximumFractionDigits: this.decimals() });
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / this.duration());
        const eased = 1 - Math.pow(1 - t, 4);
        this.el.nativeElement.textContent = fmt.format(target * eased) + this.suffix();
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }
}
