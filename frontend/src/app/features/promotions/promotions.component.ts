import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api, errorMessage, Query } from '../../core/api.service';
import { Auth } from '../../core/auth.service';
import { date } from '../../core/format';
import { LookupService } from '../../core/lookup.service';
import { Employee, Lookups, Paginated, Promotion } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { AvatarComponent, DecisionComponent, EmptyComponent, IconComponent, ModalComponent, PageHeaderComponent, PaginatorComponent, SkeletonRowsComponent, StatusBadgeComponent } from '../../shared';

@Component({
  selector: 'app-promotions',
  imports: [FormsModule, RouterLink, IconComponent, AvatarComponent, PageHeaderComponent, PaginatorComponent, StatusBadgeComponent, EmptyComponent, SkeletonRowsComponent, ModalComponent, DecisionComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './promotions.component.html',
  styles: [`
    .gl-move { display: inline-flex; align-items: center; gap: 6px; font-weight: 700; font-size: 12.5px; }
    .gl-move .from { color: var(--muted); } .gl-move .to { color: var(--green-700); background: var(--green-50); padding: 3px 8px; border-radius: 8px; }
    .bar { width: 70px; height: 6px; border-radius: 99px; background: var(--surface-2); overflow: hidden; display: inline-block; vertical-align: middle; margin-right: 6px; }
    .bar i { display: block; height: 100%; background: var(--c, var(--green-600)); border-radius: 99px; transform-origin: left; animation: grow .9s var(--ease) both; }
    .tabs { margin-bottom: 18px; }
    .due { font-weight: 700; color: var(--orange); }
  `],
})
export class PromotionsComponent implements OnInit {
  private api = inject(Api);
  private activatedRoute = inject(ActivatedRoute);
  private lookupService = inject(LookupService);
  private toast = inject(ToastService);
  readonly auth = inject(Auth);
  readonly tab = signal<'exercise' | 'eligible'>('exercise');
  readonly page = signal<Paginated<Promotion> | null>(null);
  readonly eligible = signal<{ data: Employee[]; total: number } | null>(null);
  readonly loading = signal(true);
  readonly l = signal<Lookups | null>(null);
  readonly deciding = signal<Promotion | null>(null);
  readonly recommending = signal<Employee | null>(null);
  readonly date = date;
  readonly year = new Date().getFullYear();
  f: Query = { status: '', year: '', search: '', page: 1 };
  rec: Record<string, any> = {};
  private timer?: ReturnType<typeof setTimeout>;

  async ngOnInit(): Promise<void> {
    this.f['status'] = this.activatedRoute.snapshot.queryParamMap.get('status') ?? '';
    this.load();
    this.l.set(await this.lookupService.load());
  }

  async load(page?: number): Promise<void> {
    if (page) this.f['page'] = page;
    this.loading.set(true);
    try { this.page.set(await this.api.get<Paginated<Promotion>>('promotions', { ...this.f, per_page: 15 })); }
    finally { this.loading.set(false); }
  }
  async loadEligible(): Promise<void> {
    this.tab.set('eligible');
    if (!this.eligible()) this.eligible.set(await this.api.get('promotions/eligible', { limit: 60 }));
  }
  setStatus(s: string): void { this.f['status'] = s; this.load(1); }
  searchChanged(): void { clearTimeout(this.timer); this.timer = setTimeout(() => this.load(1), 300); }

  yearsOnGrade(e: Employee): number {
    const since = e.date_of_present_appointment ?? e.date_of_first_appointment;
    return Math.floor((Date.now() - +new Date(since)) / (365.25 * 864e5));
  }

  nextGrade(e: Employee) {
    const gls = this.l()?.grade_levels ?? [];
    const cur = e.grade_level?.level ?? 1;
    return gls.find((g) => g.level > cur);
  }

  openRecommend(e: Employee): void {
    const next = this.nextGrade(e);
    const desig = this.l()?.designations.find((d) => d.cadre_id === e.cadre_id && d.grade_level === next?.level);
    this.rec = { employee_id: e.id, year: this.year, to_grade_level_id: next?.id, to_designation_id: desig?.id ?? null, exam_score: 70, aper_score: 75, effective_date: `${this.year + 1}-01-01` };
    this.recommending.set(e);
  }

  async recommend(): Promise<void> {
    try {
      await this.api.post('promotions', this.rec);
      this.toast.success('Promotion recommended', 'Sent for approval.');
      const id = this.recommending()!.id;
      this.recommending.set(null);
      this.eligible.update((x) => x && { data: x.data.filter((e) => e.id !== id), total: x.total - 1 });
      this.load(1);
    } catch (e) { this.toast.error('Could not recommend', errorMessage(e)); }
  }

  scoreColor(s: number | null): string { return (s ?? 0) >= 70 ? 'var(--green-600)' : (s ?? 0) >= 50 ? 'var(--gold-500)' : 'var(--red)'; }
  decided(): void { this.deciding.set(null); this.load(); }
}
