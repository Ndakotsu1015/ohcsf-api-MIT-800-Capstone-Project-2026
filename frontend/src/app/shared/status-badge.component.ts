import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { statusColor } from '../core/format';

@Component({
  selector: 'app-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="badge" [style.--c]="color()">{{ value() }}</span>`,
})
export class StatusBadgeComponent {
  readonly value = input<string | null | undefined>('');
  readonly color = computed(() => statusColor(this.value()));
}
