import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Api, errorMessage, fieldErrors, Query } from '../../core/api.service';
import { Auth } from '../../core/auth.service';
import { date, daysUntil, isoDate, timeAgo } from '../../core/format';
import { LookupService } from '../../core/lookup.service';
import { Deployment, Lookups, Paginated, Ref } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { EmployeePickerComponent, EmptyComponent, IconComponent, ModalComponent, PageHeaderComponent, PaginatorComponent, PickedEmployee, SkeletonRowsComponent, StatCardComponent, StatusBadgeComponent } from '../../shared';
import { OfficerCellComponent } from '../../shared/officer-cell.component';
import { DeploymentDetailComponent } from './deployment-detail.component';

interface Stats { total: number; pending: number; approved: number; reported: number; rejected: number; overdue: number; this_month: number }

/** Suggested duty stations per state (free text is allowed). */
const STATIONS: Record<string, string[]> = {
  FCT: ['Federal Secretariat Complex, Phase I, Abuja', 'Federal Secretariat Complex, Phase II, Abuja', 'Federal Secretariat Complex, Phase III, Abuja', 'Head of Service Annex, Garki, Abuja'],
  Lagos: ['Federal Secretariat, Ikoyi, Lagos', 'Federal Government Liaison Office, Alagbon, Lagos'],
  Kano: ['Federal Secretariat, Kano', 'North-West Zonal Office, Kano'],
  Rivers: ['Federal Secretariat, Port Harcourt', 'South-South Zonal Office, Port Harcourt'],
  Enugu: ['Federal Secretariat, Independence Layout, Enugu', 'South-East Zonal Office, Enugu'],
  Oyo: ['Federal Secretariat, Ikolaba, Ibadan', 'South-West Zonal Office, Ibadan'],
  Borno: ['Federal Secretariat, Maiduguri', 'North-East Zonal Office, Maiduguri'],
  Kaduna: ['Federal Secretariat, Kaduna'],
};

@Component({
  selector: 'app-deployments',
  imports: [FormsModule, IconComponent, PageHeaderComponent, PaginatorComponent, StatusBadgeComponent, EmptyComponent, SkeletonRowsComponent, StatCardComponent, ModalComponent, EmployeePickerComponent, OfficerCellComponent, DeploymentDetailComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './deployments.component.html',
  styleUrl: './deployments.component.scss',
})
export class DeploymentsComponent implements OnInit {
  private api = inject(Api);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private lookupSvc = inject(LookupService);
  readonly auth = inject(Auth);

  readonly type = (this.route.snapshot.data['type'] as 'Deployment' | 'Re-Deployment') ?? 'Deployment';
  readonly isRe = this.type === 'Re-Deployment';
  readonly page = signal<Paginated<Deployment> | null>(null);
  readonly stats = signal<Stats | null>(null);
  readonly loading = signal(true);
  readonly l = signal<Lookups | null>(null);
  readonly open = signal<number | null>(null);
  readonly creating = signal(false);
  readonly saving = signal(false);
  readonly errors = signal<Record<string, string>>({});
  readonly departments = signal<Ref[]>([]);
  readonly units = signal<Ref[]>([]);
  readonly date = date;
  readonly timeAgo = timeAgo;
  readonly daysUntil = daysUntil;
  readonly statuses = ['', 'Pending', 'Approved', 'Reported', 'Rejected'];
  readonly canCreate = computed(() => this.auth.canManageStaff() || this.auth.canApprove());
  readonly stations = signal<string[]>(STATIONS['FCT']);

  f: Query = { status: '', category: '', ministry_id: '', search: '', page: 1 };
  form: Record<string, any> = {};
  officer: PickedEmployee | null = null;
  private timer?: ReturnType<typeof setTimeout>;

  async ngOnInit(): Promise<void> {
    const qp = this.route.snapshot.queryParamMap;
    this.f['status'] = qp.get('status') ?? '';
    this.f['search'] = qp.get('search') ?? '';
    const id = Number(qp.get('id'));
    if (id) this.open.set(id);
    this.load();
    this.loadStats();
    this.l.set(await this.lookupSvc.load());
    if (qp.get('new') && this.canCreate()) this.openCreate();
  }

  async load(page?: number): Promise<void> {
    if (page) this.f['page'] = page;
    this.loading.set(true);
    try { this.page.set(await this.api.get<Paginated<Deployment>>('deployments', { ...this.f, type: this.type, per_page: 12 })); }
    finally { this.loading.set(false); }
  }

  async loadStats(): Promise<void> {
    this.stats.set(await this.api.get<Stats>('deployments/stats', { type: this.type }));
  }

  setStatus(s: string): void { this.f['status'] = s; this.load(1); }
  searchChanged(): void { clearTimeout(this.timer); this.timer = setTimeout(() => this.load(1), 300); }

  view(d: Deployment): void {
    this.open.set(d.id);
    this.router.navigate([], { queryParams: { id: d.id }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  closeDetail(): void {
    this.open.set(null);
    this.router.navigate([], { queryParams: { id: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  refresh(): void { this.load(); this.loadStats(); }

  openCreate(): void {
    const fct = this.l()?.states.find((s) => s.name === 'FCT');
    this.form = { type: this.type, category: 'General', to_state_id: fct?.id, duty_station: STATIONS['FCT'][0], effective_date: isoDate(new Date(Date.now() + 14 * 864e5)) };
    this.stations.set(STATIONS['FCT']);
    this.officer = null;
    this.errors.set({});
    this.creating.set(true);
  }

  async ministryChanged(): Promise<void> {
    this.form['to_department_id'] = null;
    this.form['to_unit_id'] = null;
    this.units.set([]);
    this.departments.set(this.form['to_ministry_id'] ? await this.lookupSvc.departments(this.form['to_ministry_id']) : []);
  }

  async departmentChanged(): Promise<void> {
    this.form['to_unit_id'] = null;
    this.units.set(this.form['to_department_id'] ? await this.lookupSvc.units(this.form['to_department_id']) : []);
  }

  stateChanged(): void {
    const s = this.l()?.states.find((x) => x.id === this.form['to_state_id']);
    const list = (s && STATIONS[s.name]) || (s ? [`Federal Secretariat, ${s.capital}`, `${s.name} State Liaison Office, ${s.capital}`] : []);
    this.stations.set(list);
    this.form['duty_station'] = list[0] ?? '';
  }

  async save(): Promise<void> {
    this.saving.set(true);
    this.errors.set({});
    try {
      const r = await this.api.post<{ data: Deployment }>('deployments', { ...this.form, employee_id: this.officer?.id });
      this.toast.success(`${this.type} ${r.data.ref_no} submitted`, 'It is now in the approval queue.');
      this.creating.set(false);
      this.refresh();
      this.view(r.data);
    } catch (e) {
      this.errors.set(fieldErrors(e));
      this.toast.error('Could not submit', errorMessage(e));
    } finally { this.saving.set(false); }
  }

  due(d: Deployment): { text: string; cls: string } | null {
    if (d.status !== 'Approved' || !d.reporting_deadline) return null;
    const n = daysUntil(d.reporting_deadline);
    return n < 0 ? { text: `${-n}d overdue`, cls: 'late' } : { text: n === 0 ? 'due today' : `${n}d to report`, cls: n <= 3 ? 'soon' : 'ok' };
  }
}
