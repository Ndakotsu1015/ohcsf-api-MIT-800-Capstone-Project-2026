import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-skeleton-rows',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`:host { display: block; padding: 12px 20px; } .r { display: flex; gap: 14px; align-items: center; padding: 10px 0; }`],
  template: `
    @for (i of rows(); track i) {
      <div class="r"><div class="skeleton" style="width:38px;height:38px;border-radius:50%"></div>
        <div style="flex:1"><div class="skeleton" style="height:12px;width:40%"></div><div class="skeleton" style="height:10px;width:25%;margin-top:8px"></div></div>
        <div class="skeleton" style="height:22px;width:80px;border-radius:99px"></div></div>
    }
  `,
})
export class SkeletonRowsComponent {
  readonly count = input(6);
  rows() { return Array.from({ length: this.count() }, (_, i) => i); }
}
