import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../core/api.service';
import { Auth } from '../../core/auth.service';
import { date, daysUntil, timeAgo } from '../../core/format';
import { Deployment } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { DecisionComponent, IconComponent, ModalComponent, StatusBadgeComponent } from '../../shared';
import { DeploymentLetterComponent } from '../../shared/deployment-letter.component';
import { OfficerCellComponent } from '../../shared/officer-cell.component';
import { QrCodeComponent } from '../../shared/qr-code.component';
import { TimelineComponent } from '../../shared/timeline.component';
import { verifyUrl } from '../../core/print';

/** Drawer with everything about one deployment: movement, timeline, letter, decision. */
@Component({
  selector: 'app-deployment-detail',
  imports: [RouterLink, ModalComponent, IconComponent, StatusBadgeComponent, DecisionComponent, OfficerCellComponent, TimelineComponent, DeploymentLetterComponent, QrCodeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './deployment-detail.component.scss',
  templateUrl: './deployment-detail.component.html',
})
export class DeploymentDetailComponent {
  private api = inject(Api);
  private toast = inject(ToastService);
  readonly auth = inject(Auth);
  readonly id = input.required<number>();
  readonly close = output<void>();
  readonly changed = output<void>();
  readonly d = signal<Deployment | null>(null);
  readonly tab = signal<'overview' | 'timeline' | 'letter'>('overview');
  readonly deciding = signal(false);
  readonly date = date;
  readonly timeAgo = timeAgo;
  readonly daysUntil = daysUntil;
  readonly verifyUrl = verifyUrl;

  constructor() {
    effect(() => { this.load(this.id()); });
  }

  async load(id: number): Promise<void> {
    try { this.d.set((await this.api.get<{ data: Deployment }>(`deployments/${id}`)).data); }
    catch (e) { this.toast.error('Could not load deployment', errorMessage(e)); this.close.emit(); }
  }

  decided(): void {
    this.deciding.set(false);
    this.load(this.id());
    this.changed.emit();
  }

  deadline(d: Deployment): { text: string; cls: string } {
    if (d.status === 'Reported') return { text: d.reporting_log?.on_time === false ? 'Reported late' : 'Reported on time', cls: d.reporting_log?.on_time === false ? 'late' : 'ok' };
    if (!d.reporting_deadline || d.status !== 'Approved') return { text: '—', cls: '' };
    const n = daysUntil(d.reporting_deadline);
    return n < 0 ? { text: `${-n} day${n === -1 ? '' : 's'} overdue`, cls: 'late' } : { text: n === 0 ? 'Due today' : `${n} day${n === 1 ? '' : 's'} left to report`, cls: n <= 3 ? 'soon' : 'ok' };
  }

  // copy(text: string): void {
  //   navigator.clipboard?.writeText(text).then(() => this.toast.success('Copied', text));
  // }
}
