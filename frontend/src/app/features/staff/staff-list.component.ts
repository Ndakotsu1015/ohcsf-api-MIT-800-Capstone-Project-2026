import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api, errorMessage, Query } from '../../core/api.service';
import { Auth } from '../../core/auth.service';
import { date } from '../../core/format';
import { Employee, Lookups, Paginated } from '../../core/models';
import { LookupService } from '../../core/lookup.service';
import { ToastService } from '../../core/toast.service';
import { AvatarComponent, EmptyComponent, IconComponent, PageHeaderComponent, PaginatorComponent, SkeletonRowsComponent, StatusBadgeComponent } from '../../shared';

@Component({
  selector: 'app-staff-list',
  imports: [FormsModule, RouterLink, IconComponent, AvatarComponent, PageHeaderComponent, PaginatorComponent, StatusBadgeComponent, EmptyComponent, SkeletonRowsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './staff-list.component.html',
  styleUrl: './staff-list.component.scss',
})
export class StaffListComponent implements OnInit {
  private api = inject(Api);
  private lookupService = inject(LookupService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private toast = inject(ToastService);
  readonly auth = inject(Auth);
  readonly lookups = signal<Lookups | null>(null);
  readonly page = signal<Paginated<Employee> | null>(null);
  readonly loading = signal(true);
  readonly view = signal<'grid' | 'table'>((localStorage.getItem('ohcsf.staffView') as 'grid' | 'table') ?? 'grid');
  readonly showFilters = signal(false);
  readonly exporting = signal(false);
  readonly date = date;

  f: Query = { search: '', ministry_id: '', cadre_id: '', grade_category: '', zone_id: '', gender: '', employment_status: '', sort: 'last_name', page: 1 };
  private timer?: ReturnType<typeof setTimeout>;

  async ngOnInit(): Promise<void> {
    const qp = this.route.snapshot.queryParamMap;
    for (const k of Object.keys(this.f)) if (qp.get(k)) this.f[k] = qp.get(k);
    this.route.queryParamMap.subscribe((p) => {
      if (p.get('search') !== null && p.get('search') !== this.f['search']) { this.f['search'] = p.get('search'); this.load(1); }
    });
    this.lookups.set(await this.lookupService.load());
    if (Object.entries(this.f).some(([k, v]) => !['search', 'sort', 'page'].includes(k) && v)) this.showFilters.set(true);
    this.load();
  }

  async load(page?: number): Promise<void> {
    if (page) this.f['page'] = page;
    this.loading.set(true);
    try {
      this.page.set(await this.api.get<Paginated<Employee>>('employees', { ...this.f, per_page: this.view() === 'grid' ? 24 : 20 }));
      this.router.navigate([], { queryParams: this.cleanParams(), replaceUrl: true });
    } finally {
      this.loading.set(false);
    }
  }

  private cleanParams(): Query {
    const out: Query = {};
    for (const [k, v] of Object.entries(this.f)) if (v && !(k === 'page' && v == 1) && !(k === 'sort' && v === 'last_name')) out[k] = v;
    return out;
  }

  searchChanged(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.load(1), 300);
  }

  setView(v: 'grid' | 'table'): void {
    this.view.set(v);
    localStorage.setItem('ohcsf.staffView', v);
    this.load(1);
  }

  activeFilters(): number {
    return ['ministry_id', 'cadre_id', 'grade_category', 'zone_id', 'gender', 'employment_status'].filter((k) => this.f[k]).length;
  }

  reset(): void {
    for (const k of ['ministry_id', 'cadre_id', 'grade_category', 'zone_id', 'gender', 'employment_status', 'search']) this.f[k] = '';
    this.load(1);
  }

  async export(): Promise<void> {
    this.exporting.set(true);
    try {
      await this.api.download('employees/export', this.f, `nominal-roll-${new Date().toISOString().slice(0, 10)}.csv`);
      this.toast.success('Nominal roll exported', 'CSV download started.');
    } catch (e) {
      this.toast.error('Export failed', errorMessage(e));
    } finally {
      this.exporting.set(false);
    }
  }
}
