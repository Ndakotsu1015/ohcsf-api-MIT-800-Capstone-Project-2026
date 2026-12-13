import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, errorMessage } from '../core/api.service';
import { ToastService } from '../core/toast.service';
import { IconComponent } from './icon.component';
import { ModalComponent } from './modal.component';

/** Approve / reject dialog for workflow records (deployments, requests, leave, promotions). */
@Component({
  selector: 'app-decision',
  imports: [FormsModule, ModalComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .choice { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 16px 0; }
    .choice button { display: flex; align-items: center; gap: 10px; padding: 14px; border-radius: 14px; border: 2px solid var(--border); background: var(--surface); cursor: pointer; font-family: inherit; font-weight: 700; font-size: 14px; color: var(--text-2); transition: all .2s var(--ease); }
    .choice button.ok.on { border-color: var(--green-600); background: var(--green-50); color: var(--green-700); }
    .choice button.no.on { border-color: var(--red); background: color-mix(in srgb, var(--red) 8%, transparent); color: var(--red); }
  `],
  template: `
    <app-modal [title]="title()" icon="check-circle" subtitle="Your decision is recorded in the audit trail." (close)="close.emit()">
      <ng-content />
      <div class="choice">
        <button type="button" class="ok" [class.on]="action() === 'approve'" (click)="action.set('approve')"><app-icon name="check-circle" [size]="20" /> Approve</button>
        <button type="button" class="no" [class.on]="action() === 'reject'" (click)="action.set('reject')"><app-icon name="x-circle" [size]="20" /> Reject</button>
      </div>
      <label class="field"><span>Remarks / minute {{ action() === 'reject' ? '(required)' : '(optional)' }}</span>
        <textarea class="input" [(ngModel)]="remarks" placeholder="e.g. Approved in line with PSR 020703. Officer to resume at new MDA within two weeks."></textarea></label>
      <ng-container footer>
        <button class="btn" (click)="close.emit()">Cancel</button>
        <button class="btn" [class.primary]="action() === 'approve'" [class.solid-danger]="action() === 'reject'" [disabled]="busy() || (action() === 'reject' && !remarks.trim())" (click)="submit()">
          @if (busy()) { <span class="spin"></span> } Confirm {{ action() === 'approve' ? 'approval' : 'rejection' }}
        </button>
      </ng-container>
    </app-modal>
  `,
})
export class DecisionComponent {
  private api = inject(Api);
  private toast = inject(ToastService);
  readonly title = input('Decide on request');
  readonly endpoint = input.required<string>();
  readonly recordId = input.required<number>();
  /** Extra fields sent with the decision (e.g. receiving MDA for a request). */
  readonly extra = input<Record<string, unknown>>({});
  readonly close = output<void>();
  readonly decided = output<string>();
  readonly action = signal<'approve' | 'reject'>('approve');
  readonly busy = signal(false);
  remarks = '';

  async submit(): Promise<void> {
    this.busy.set(true);
    try {
      const res = await this.api.post<{ message: string }>(`${this.endpoint()}/${this.recordId()}/${this.action()}`, { ...(this.action() === 'approve' ? this.extra() : {}), remarks: this.remarks || null });
      this.toast.success(res.message);
      this.decided.emit(this.action());
    } catch (e) {
      this.toast.error('Action failed', errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
