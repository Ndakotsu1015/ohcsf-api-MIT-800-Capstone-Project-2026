import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Employee } from '../core/models';
import { AvatarComponent } from './avatar.component';

/** Avatar + name + IPPIS / grade line used across the deployment tables. */
@Component({
  selector: 'app-officer',
  imports: [AvatarComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host { display: block; min-width: 0; }
    a, div.o { display: flex; align-items: center; gap: 10px; color: inherit; text-decoration: none; min-width: 0; }
    a:hover b { color: var(--green-600); }
    b { display: block; font-size: 13.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; transition: color .2s; }
    small { display: block; font-size: 11.5px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    span { min-width: 0; }
  `],
  template: `
    @if (e(); as e) {
      @if (link()) {
        <a [routerLink]="['/staff', e.id]" (click)="$event.stopPropagation()"><app-avatar [seed]="e.id" [gender]="e.gender" [photo]="e.photo_url" [size]="size()" />
          <span><b>{{ e.title }} {{ e.first_name }} {{ e.last_name }}</b><small>{{ sub() ?? (e.designation?.name ?? e.grade_level?.name) }}</small></span></a>
      } @else {
        <div class="o"><app-avatar [seed]="e.id" [gender]="e.gender" [photo]="e.photo_url" [size]="size()" />
          <span><b>{{ e.title }} {{ e.first_name }} {{ e.last_name }}</b><small>{{ sub() ?? (e.designation?.name ?? e.grade_level?.name) }}</small></span></div>
      }
    }
  `,
})
export class OfficerCellComponent {
  readonly e = input<Employee | null | undefined>(null);
  readonly sub = input<string | null>(null);
  readonly size = input(36);
  readonly link = input(true);
}
