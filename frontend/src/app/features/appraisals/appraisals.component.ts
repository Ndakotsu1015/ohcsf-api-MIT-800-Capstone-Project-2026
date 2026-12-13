import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ChartConfiguration } from 'chart.js';
import { Api, errorMessage, fieldErrors, Query } from '../../core/api.service';
import { Auth } from '../../core/auth.service';
import { Appraisal, Paginated } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { AvatarComponent, ChartComponent, EmployeePickerComponent, EmptyComponent, IconComponent, ModalComponent, PageHeaderComponent, PaginatorComponent, PickedEmployee, SkeletonRowsComponent, StatusBadgeComponent } from '../../shared';

const CRITERIA = [
  { key: 'job_knowledge', label: 'Job knowledge', hint: 'Understanding of duties, rules and procedures' },
  { key: 'quality_of_work', label: 'Quality of work', hint: 'Accuracy, thoroughness and output' },
  { key: 'punctuality', label: 'Punctuality & attendance', hint: 'Reliability and time management' },
  { key: 'initiative', label: 'Initiative', hint: 'Resourcefulness and problem solving' },
  { key: 'communication', label: 'Communication', hint: 'Written and oral expression' },
  { key: 'leadership', label: 'Leadership & teamwork', hint: 'Supervision, cooperation and mentoring' },
] as const;
const LEVELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Outstanding'];

@Component({
  selector: 'app-appraisals',
  imports: [FormsModule, RouterLink, IconComponent, AvatarComponent, PageHeaderComponent, PaginatorComponent, StatusBadgeComponent, EmptyComponent, SkeletonRowsComponent, ModalComponent, EmployeePickerComponent, ChartComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './appraisals.component.html',
  styles: [`
    .score { display: inline-flex; align-items: center; gap: 8px; font-weight: 800; }
    .score .bar { width: 80px; height: 7px; border-radius: 99px; background: var(--surface-2); overflow: hidden; }
    .score .bar i { display: block; height: 100%; background: var(--c); border-radius: 99px; transform-origin: left; animation: grow .9s var(--ease) both; }
    .crit { display: grid; grid-template-columns: 1fr auto; gap: 6px 16px; align-items: center; padding: 12px 0; border-bottom: 1px dashed var(--border); }
    .crit b { font-size: 13.5px; } .crit small { color: var(--muted); font-size: 12px; }
    .stars { display: flex; gap: 4px; grid-row: span 2; }
    .stars button { width: 34px; height: 34px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); cursor: pointer; font-weight: 800; color: var(--muted); transition: all .2s var(--ease-spring); }
    .stars button.on { background: var(--green-600); border-color: var(--green-600); color: #fff; transform: scale(1.06); }
    .stars button:hover { transform: translateY(-2px); }
    .total { display: flex; align-items: center; gap: 14px; padding: 14px; border-radius: 14px; margin-top: 16px; background: var(--green-50); }
    .total b { font-size: 30px; color: var(--green-700); }
    .top { display: grid; grid-template-columns: 1.4fr 1fr; gap: 20px; margin-bottom: 20px; }
    .dist { display: flex; flex-direction: column; gap: 10px; }
    @media (max-width: 1000px) { .top { grid-template-columns: 1fr; } }
  `],
})
export class AppraisalsComponent implements OnInit {
  private api = inject(Api);
  private toast = inject(ToastService);
  readonly auth = inject(Auth);
  readonly page = signal<Paginated<Appraisal> | null>(null);
  readonly all = signal<Appraisal[]>([]);
  readonly loading = signal(true);
  readonly creating = signal(false);
  readonly saving = signal(false);
  readonly errors = signal<Record<string, string>>({});
  readonly criteria = CRITERIA;
  readonly levels = LEVELS;
  readonly year = new Date().getFullYear();
  f: Query = { year: this.year - 1, rating: '', search: '', page: 1 };
  form: Record<string, any> = {};
  officer: PickedEmployee | null = null;
  appraiser: PickedEmployee | null = null;
  readonly formTotal = signal(0);
  private timer?: ReturnType<typeof setTimeout>;

  readonly ratingChart = computed<ChartConfiguration | null>(() => {
    const rows = this.all(); if (!rows.length) return null;
    const order = ['Outstanding', 'Excellent', 'Very Good', 'Good', 'Fair', 'Poor'];
    const colors = ['#008751', '#34c38f', '#2f80ed', '#8b5cf6', '#f2994a', '#e5484d'];
    return {
      type: 'bar',
      data: { labels: order, datasets: [{ label: 'Officers', data: order.map((r) => rows.filter((a) => a.rating === r).length), backgroundColor: colors, borderRadius: 8 }] },
      options: { plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true } } },
    };
  });
  readonly averages = computed(() => {
    const rows = this.all(); if (!rows.length) return [];
    return CRITERIA.map((c) => ({ ...c, avg: rows.reduce((s, a) => s + (a as any)[c.key], 0) / rows.length }));
  });

  ngOnInit(): void { this.load(); this.loadAll(); }

  async load(page?: number): Promise<void> {
    if (page) this.f['page'] = page;
    this.loading.set(true);
    try { this.page.set(await this.api.get<Paginated<Appraisal>>('appraisals', { ...this.f, per_page: 15 })); }
    finally { this.loading.set(false); }
  }
  async loadAll(): Promise<void> { this.all.set((await this.api.get<{ data: Appraisal[] }>('appraisals', { year: this.f['year'], all: 1 })).data); }
  yearChanged(): void { this.load(1); this.loadAll(); }
  searchChanged(): void { clearTimeout(this.timer); this.timer = setTimeout(() => this.load(1), 300); }

  openCreate(): void {
    this.form = { year: this.year, status: 'Submitted', comments: '' };
    for (const c of CRITERIA) this.form[c.key] = 3;
    this.officer = null; this.appraiser = null;
    this.errors.set({});
    this.recalc();
    this.creating.set(true);
  }
  set(k: string, v: number): void { this.form[k] = v; this.recalc(); }
  recalc(): void { this.formTotal.set(Math.round((CRITERIA.reduce((s, c) => s + (this.form[c.key] ?? 0), 0) / (CRITERIA.length * 5)) * 100)); }
  rating(s: number): string { return s >= 90 ? 'Outstanding' : s >= 80 ? 'Excellent' : s >= 70 ? 'Very Good' : s >= 60 ? 'Good' : s >= 50 ? 'Fair' : 'Poor'; }
  color(s: number): string { return s >= 80 ? 'var(--green-600)' : s >= 60 ? 'var(--blue)' : s >= 50 ? 'var(--orange)' : 'var(--red)'; }

  async save(): Promise<void> {
    this.saving.set(true);
    try {
      await this.api.post('appraisals', { ...this.form, employee_id: this.officer?.id, appraiser_id: this.appraiser?.id ?? null });
      this.toast.success('APER submitted', `Score ${this.formTotal()}% · ${this.rating(this.formTotal())}`);
      this.creating.set(false);
      this.load(1); this.loadAll();
    } catch (e) {
      this.errors.set(fieldErrors(e));
      this.toast.error('Could not save', errorMessage(e));
    } finally { this.saving.set(false); }
  }
}
