import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api, errorMessage, Query } from '../../core/api.service';
import { Auth } from '../../core/auth.service';
import { date, timeAgo } from '../../core/format';
import { LookupService } from '../../core/lookup.service';
import { Employee, Lookups, Paginated } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { EmptyComponent, IconComponent, ModalComponent, PageHeaderComponent, PaginatorComponent, SkeletonRowsComponent, StatCardComponent, StatusBadgeComponent } from '../../shared';
import { IdCardComponent } from '../../shared/id-card.component';
import { OfficerCellComponent } from '../../shared/officer-cell.component';

interface Stats { total: number; pending: number; enrolled: number; verified: number; biometrics: number; coverage_pct: number; avg_quality: number; this_month: number }

@Component({
  selector: 'app-enrollment',
  imports: [FormsModule, RouterLink, IconComponent, PageHeaderComponent, PaginatorComponent, StatusBadgeComponent, EmptyComponent, SkeletonRowsComponent, StatCardComponent, ModalComponent, IdCardComponent, OfficerCellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './enrollment.component.html',
  styleUrl: './enrollment.component.scss',
})
export class EnrollmentComponent implements OnInit {
  private api = inject(Api);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private lookupSvc = inject(LookupService);
  readonly auth = inject(Auth);
  readonly page = signal<Paginated<Employee> | null>(null);
  readonly stats = signal<Stats | null>(null);
  readonly loading = signal(true);
  readonly l = signal<Lookups | null>(null);
  readonly card = signal<Employee | null>(null);
  readonly busyId = signal<number | null>(null);
  readonly exporting = signal(false);
  readonly date = date;
  readonly timeAgo = timeAgo;
  readonly tabs = [
    { key: '', label: 'All officers', icon: 'users' },
    { key: 'Pending', label: 'Pending capture', icon: 'clock' },
    { key: 'Enrolled', label: 'Awaiting verification', icon: 'fingerprint' },
    { key: 'Verified', label: 'Verified', icon: 'badge-check' },
  ];
  readonly tabCount = computed(() => {
    const s = this.stats();
    return { '': s?.total, Pending: s?.pending, Enrolled: s?.enrolled, Verified: s?.verified } as Record<string, number | undefined>;
  });

  f: Query = { enrollment_status: '', ministry_id: '', search: '', sort: '-enrolled_at', page: 1 };
  private timer?: ReturnType<typeof setTimeout>;

  async ngOnInit(): Promise<void> {
    const qp = this.route.snapshot.queryParamMap;
    this.f['enrollment_status'] = qp.get('enrollment_status') ?? '';
    this.f['search'] = qp.get('search') ?? '';
    this.load();
    this.loadStats();
    this.l.set(await this.lookupSvc.load());
  }

  async load(page?: number): Promise<void> {
    if (page) this.f['page'] = page;
    this.loading.set(true);
    this.router.navigate([], { queryParams: { enrollment_status: this.f['enrollment_status'] || null, search: this.f['search'] || null }, replaceUrl: true });
    try { this.page.set(await this.api.get<Paginated<Employee>>('employees', { ...this.f, per_page: 12 })); }
    finally { this.loading.set(false); }
  }

  async loadStats(): Promise<void> {
    this.stats.set(await this.api.get<Stats>('enrollment/stats'));
  }

  tab(k: string): void { this.f['enrollment_status'] = k; this.load(1); }
  searchChanged(): void { clearTimeout(this.timer); this.timer = setTimeout(() => this.load(1), 300); }

  sortBy(col: string): void {
    this.f['sort'] = this.f['sort'] === col ? '-' + col : col;
    this.load(1);
  }

  sortIcon(col: string): string {
    return this.f['sort'] === col ? '↑' : this.f['sort'] === '-' + col ? '↓' : '⇅';
  }

  async verify(e: Employee): Promise<void> {
    this.busyId.set(e.id);
    try {
      const r = await this.api.post<{ message: string }>(`employees/${e.id}/verify-enrollment`);
      this.toast.success(r.message, `${e.first_name} ${e.last_name} is now fully enrolled.`);
      this.load();
      this.loadStats();
    } catch (err) {
      this.toast.error('Could not verify', errorMessage(err));
    } finally { this.busyId.set(null); }
  }

  async export(): Promise<void> {
    this.exporting.set(true);
    try {
      await this.api.download('reports/export', { dataset: 'enrollment', ministry_id: this.f['ministry_id'] }, `ohcsf-enrollment-${new Date().toISOString().slice(0, 10)}.csv`);
      this.toast.success('Enrollment register exported');
    } catch (e) { this.toast.error('Export failed', errorMessage(e)); }
    finally { this.exporting.set(false); }
  }

  fingers(e: Employee): number { return e.biometric?.fingers?.length ?? 0; }
}
