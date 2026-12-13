import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api, errorMessage, fieldErrors, Query } from '../../core/api.service';
import { Auth } from '../../core/auth.service';
import { date, isoDate, timeAgo } from '../../core/format';
import { LookupService } from '../../core/lookup.service';
import { Lookups, Paginated, RedeploymentRequest } from '../../core/models';
import { printElement, verifyUrl } from '../../core/print';
import { ToastService } from '../../core/toast.service';
import { EmployeePickerComponent, EmptyComponent, IconComponent, ModalComponent, PageHeaderComponent, PaginatorComponent, PickedEmployee, SkeletonRowsComponent, StatusBadgeComponent } from '../../shared';
import { OfficerCellComponent } from '../../shared/officer-cell.component';
import { QrCodeComponent } from '../../shared/qr-code.component';
import { TimelineComponent } from '../../shared/timeline.component';

const REASON_ICON: Record<string, string> = {
  'Spouse Location': 'heart', 'Health / Medical': 'activity', 'Career Development': 'trending', 'Skill Mismatch': 'target',
  'Security Concerns': 'shield', 'Family Responsibilities': 'users', 'Staff Rationalisation': 'layers', 'Further Studies': 'graduation',
};

@Component({
  selector: 'app-requests',
  imports: [FormsModule, RouterLink, IconComponent, PageHeaderComponent, PaginatorComponent, StatusBadgeComponent, EmptyComponent, SkeletonRowsComponent, ModalComponent, EmployeePickerComponent, OfficerCellComponent, TimelineComponent, QrCodeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './requests.component.html',
  styleUrl: './requests.component.scss',
})
export class RequestsComponent implements OnInit {
  private api = inject(Api);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private lookupSvc = inject(LookupService);
  readonly auth = inject(Auth);
  readonly page = signal<Paginated<RedeploymentRequest> | null>(null);
  readonly loading = signal(true);
  readonly l = signal<Lookups | null>(null);
  readonly creating = signal(false);
  readonly saving = signal(false);
  readonly errors = signal<Record<string, string>>({});
  readonly detail = signal<RedeploymentRequest | null>(null);
  readonly approving = signal(false);
  readonly rejecting = signal(false);
  readonly decision: Record<string, any> = {};
  readonly busy = signal(false);
  readonly isStaff = computed(() => this.auth.user()?.role === 'staff');
  readonly date = date;
  readonly timeAgo = timeAgo;
  readonly verifyUrl = verifyUrl;
  readonly icon = (r: string) => REASON_ICON[r] ?? 'inbox';
  private slip = viewChild<ElementRef<HTMLElement>>('slip');

  f: Query = { status: '', reason_category: '', search: '', page: 1 };
  form: Record<string, any> = {};
  officer: PickedEmployee | null = null;
  remarks = '';
  private timer?: ReturnType<typeof setTimeout>;

  async ngOnInit(): Promise<void> {
    const qp = this.route.snapshot.queryParamMap;
    this.f['search'] = qp.get('search') ?? '';
    this.f['status'] = qp.get('status') ?? '';
    this.load();
    const id = Number(qp.get('id'));
    if (id) this.view(id);
    this.l.set(await this.lookupSvc.load());
    if (qp.get('new')) this.openCreate();
  }

  async load(page?: number): Promise<void> {
    if (page) this.f['page'] = page;
    this.loading.set(true);
    try { this.page.set(await this.api.get<Paginated<RedeploymentRequest>>('redeployment-requests', { ...this.f, per_page: 10 })); }
    finally { this.loading.set(false); }
  }

  setStatus(s: string): void { this.f['status'] = s; this.load(1); }
  searchChanged(): void { clearTimeout(this.timer); this.timer = setTimeout(() => this.load(1), 300); }

  async view(id: number): Promise<void> {
    try {
      this.detail.set((await this.api.get<{ data: RedeploymentRequest }>(`redeployment-requests/${id}`)).data);
      this.router.navigate([], { queryParams: { id }, queryParamsHandling: 'merge', replaceUrl: true });
    } catch (e) { this.toast.error('Could not open request', errorMessage(e)); }
  }

  closeDetail(): void {
    this.detail.set(null);
    this.router.navigate([], { queryParams: { id: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  openCreate(): void {
    this.form = { reason_category: this.l()?.request_reasons[0] ?? 'Spouse Location', preferred_state_id: this.l()?.states.find((s) => s.name === 'FCT')?.id };
    this.officer = null;
    this.errors.set({});
    this.creating.set(true);
  }

  async save(): Promise<void> {
    this.saving.set(true);
    this.errors.set({});
    try {
      const r = await this.api.post<{ data: RedeploymentRequest }>('redeployment-requests', { ...this.form, employee_id: this.isStaff() ? this.auth.user()?.employee_id : this.officer?.id });
      this.toast.success('Request submitted', `Track it with reference ${r.data.ref_no}.`);
      this.creating.set(false);
      this.load(1);
      this.view(r.data.id);
    } catch (e) {
      this.errors.set(fieldErrors(e));
      this.toast.error('Could not submit', errorMessage(e));
    } finally { this.saving.set(false); }
  }

  startApprove(r: RedeploymentRequest): void {
    Object.assign(this.decision, {
      to_ministry_id: r.preferred_ministry_id, to_state_id: r.preferred_state_id,
      duty_station: `Headquarters, ${r.preferred_ministry?.name ?? ''}`.trim(), effective_date: isoDate(new Date(Date.now() + 14 * 864e5)),
    });
    this.remarks = '';
    this.approving.set(true);
  }

  async approve(): Promise<void> {
    const r = this.detail();
    if (!r) return;
    this.busy.set(true);
    try {
      const res = await this.api.post<{ data: RedeploymentRequest; message: string }>(`redeployment-requests/${r.id}/approve`, { ...this.decision, remarks: this.remarks || null });
      this.toast.success(res.message, `Re-deployment ${res.data.deployment?.ref_no ?? ''} created.`);
      this.approving.set(false);
      this.detail.set(res.data);
      this.load();
    } catch (e) { this.toast.error('Approval failed', errorMessage(e)); }
    finally { this.busy.set(false); }
  }

  async reject(): Promise<void> {
    const r = this.detail();
    if (!r || !this.remarks.trim()) return;
    this.busy.set(true);
    try {
      await this.api.post(`redeployment-requests/${r.id}/reject`, { remarks: this.remarks });
      this.toast.success('Request rejected');
      this.rejecting.set(false);
      this.view(r.id);
      this.load();
    } catch (e) { this.toast.error('Could not reject', errorMessage(e)); }
    finally { this.busy.set(false); }
  }

  async withdraw(r: RedeploymentRequest): Promise<void> {
    if (!confirm(`Withdraw request ${r.ref_no}?`)) return;
    try {
      await this.api.delete(`redeployment-requests/${r.id}`);
      this.toast.success('Request withdrawn');
      this.closeDetail();
      this.load();
    } catch (e) { this.toast.error('Could not withdraw', errorMessage(e)); }
  }

  canWithdraw(r: RedeploymentRequest): boolean {
    const u = this.auth.user();
    return r.status === 'Pending' && (u?.role === 'staff' ? r.employee_id === u.employee_id : this.auth.canManageStaff());
  }

  printSlip(): void { printElement(this.slip()?.nativeElement); }
}
