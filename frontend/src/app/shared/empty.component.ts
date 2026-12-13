import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-empty',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="empty"><div class="ill"><app-icon [name]="icon()" [size]="30" /></div><h4>{{ title() }}</h4><p class="small">{{ text() }}</p><ng-content /></div>`,
})
export class EmptyComponent {
  readonly icon = input('search');
  readonly title = input('Nothing here yet');
  readonly text = input('');
}
