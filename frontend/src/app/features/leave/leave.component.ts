import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api, errorMessage, fieldErrors, Query } from '../../core/api.service';
import { Auth } from '../../core/auth.service';
import { date } from '../../core/format';
import { LookupService } from '../../core/lookup.service';
import { LeaveRequest, LeaveType, Paginated } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { AvatarComponent, DecisionComponent, EmployeePickerComponent, EmptyComponent, IconComponent, ModalComponent, PageHeaderComponent, PaginatorComponent, PickedEmployee, SkeletonRowsComponent, StatusBadgeComponent } from '../../shared';

@Component({
  selector: 'app-leave',
  imports: [FormsModule, RouterLink, IconComponent, AvatarComponent, PageHeaderComponent, PaginatorComponent, StatusBadgeComponent, EmptyComponent, SkeletonRowsComponent, ModalComponent, DecisionComponent, EmployeePickerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './leave.component.html',
  styleUrl: './leave.component.scss',
})
export class LeaveComponent implements OnInit {
  private api = inject(Api);
  private activatedRoute = inject(ActivatedRoute);
  private lookupService = inject(LookupService);
  private toast = inject(ToastService);
  readonly auth = inject(Auth);
  readonly types = signal<LeaveType[]>([]);
  readonly page = signal<Paginated<LeaveRequest> | null>(null);
  readonly mine = signal<LeaveRequest[]>([]);
  readonly loading = signal(true);
  readonly applying = signal(false);
  readonly deciding = signal<LeaveRequest | null>(null);
  readonly saving = signal(false);
  readonly errors = signal<Record<string, string>>({});
  readonly date = date;
  readonly isStaff = computed(() => this.auth.hasRole('staff'));

  f: Query = { status: '', leave_type_id: '', search: '', current: '', page: 1 };
  form: Record<string, any> = {};
  officer: PickedEmployee | null = null;
  relief: PickedEmployee | null = null;
  private timer?: ReturnType<typeof setTimeout>;

  /** Remaining days per leave type for the signed-in officer (this calendar year). */
  readonly balances = computed(() => {
    const year = String(new Date().getFullYear());
    const gl = this.auth.user()?.employee?.grade_level?.level ?? 8;
    const shown = ['Annual Leave', 'Casual Leave', 'Sick Leave', 'Examination Leave'];
    return shown.map((n) => this.types().find((t) => t.name === n)).filter((t): t is LeaveType => !!t).map((t) => {
      const allowed = t.name === 'Annual Leave' ? (gl >= 7 ? 30 : 21) : t.days_allowed;
      const used = this.mine().filter((l) => l.leave_type_id === t.id && l.status === 'Approved' && l.start_date.startsWith(year)).reduce((s, l) => s + l.days, 0);
      return { ...t, allowed, used, left: Math.max(0, allowed - used), pct: Math.min(100, (used / Math.max(1, allowed)) * 100) };
    });
  });

  readonly workingDays = computed(() => this.countWeekdays(this.formStart(), this.formEnd()));
  readonly formStart = signal('');
  readonly formEnd = signal('');

  async ngOnInit(): Promise<void> {
    this.f['status'] = this.activatedRoute.snapshot.queryParamMap.get('status') ?? '';
    const l = await this.lookupService.load();
    this.types.set(l.leave_types);
    this.load();
    this.loadMine();
  }

  async load(page?: number): Promise<void> {
    if (page) this.f['page'] = page;
    this.loading.set(true);
    try { this.page.set(await this.api.get<Paginated<LeaveRequest>>('leave-requests', { ...this.f, per_page: 15 })); }
    finally { this.loading.set(false); }
  }

  async loadMine(): Promise<void> {
    const id = this.auth.user()?.employee_id;
    if (!id) return;
    this.mine.set((await this.api.get<{ data: LeaveRequest[] }>('leave-requests', { employee_id: id, all: 1 })).data);
  }

  setStatus(s: string): void { this.f['status'] = s; this.f['current'] = ''; this.load(1); }
  onLeaveToday(): void { this.f['status'] = ''; this.f['current'] = '1'; this.load(1); }
  searchChanged(): void { clearTimeout(this.timer); this.timer = setTimeout(() => this.load(1), 300); }

  openApply(type?: LeaveType): void {
    const start = new Date(Date.now() + 7 * 864e5);
    const end = new Date(start.getTime() + 11 * 864e5);
    this.form = { leave_type_id: type?.id ?? this.types().find((t) => t.name === 'Annual Leave')?.id, start_date: start.toISOString().slice(0, 10), end_date: end.toISOString().slice(0, 10), reason: '' };
    this.formStart.set(this.form['start_date']); this.formEnd.set(this.form['end_date']);
    this.officer = null; this.relief = null;
    this.errors.set({});
    this.applying.set(true);
  }

  countWeekdays(a: string, b: string): number {
    if (!a || !b || b < a) return 0;
    let n = 0;
    for (let d = new Date(a + 'T00:00:00'); d <= new Date(b + 'T00:00:00'); d.setDate(d.getDate() + 1)) if (d.getDay() % 6) n++;
    return n;
  }

  async apply(): Promise<void> {
    this.saving.set(true);
    this.errors.set({});
    try {
      const employee_id = this.isStaff() ? this.auth.user()?.employee_id : (this.officer?.id ?? this.auth.user()?.employee_id);
      await this.api.post('leave-requests', { ...this.form, employee_id, relief_officer_id: this.relief?.id ?? null });
      this.toast.success('Leave application submitted', `${this.workingDays()} working days · awaiting approval`);
      this.applying.set(false);
      this.load(1); this.loadMine();
    } catch (e) {
      this.errors.set(fieldErrors(e));
      this.toast.error('Could not submit', errorMessage(e));
    } finally { this.saving.set(false); }
  }

  decided(): void { this.deciding.set(null); this.load(); }
}
