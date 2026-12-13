import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ChartConfiguration } from 'chart.js';
import { Api } from '../../core/api.service';
import { date } from '../../core/format';
import { LookupService } from '../../core/lookup.service';
import { ChartPoint, Employee, Lookups } from '../../core/models';
import { AvatarComponent, ChartComponent, EmptyComponent, IconComponent, PageHeaderComponent, StatCardComponent } from '../../shared';

interface RetirementResponse {
  data: Employee[];
  summary: { total: number; next_90_days: number; by_age: number; by_service: number; directors: number };
  by_quarter: ChartPoint[];
}

@Component({
  selector: 'app-retirements',
  imports: [FormsModule, RouterLink, IconComponent, AvatarComponent, PageHeaderComponent, StatCardComponent, ChartComponent, EmptyComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './retirements.component.html',
  styleUrl: './retirements.component.scss',
})
export class RetirementsComponent implements OnInit {
  private api = inject(Api);
  private lookupService = inject(LookupService);
  readonly r = signal<RetirementResponse | null>(null);
  readonly l = signal<Lookups | null>(null);
  readonly loading = signal(true);
  readonly date = date;
  months = 24;
  ministry: number | '' = '';

  /** Group officers by month of retirement for the timeline. */
  readonly groups = computed(() => {
    const map = new Map<string, Employee[]>();
    for (const e of this.r()?.data ?? []) {
      const k = e.retirement_date.slice(0, 7);
      map.set(k, [...(map.get(k) ?? []), e]);
    }
    return [...map.entries()].map(([k, list]) => ({ key: k, label: new Date(k + '-01T00:00:00').toLocaleDateString('en-NG', { month: 'long', year: 'numeric' }), list }));
  });

  readonly chart = computed<ChartConfiguration | null>(() => {
    const q = this.r()?.by_quarter; if (!q?.length) return null;
    return {
      type: 'bar',
      data: { labels: q.map((p) => p.label), datasets: [{ label: 'Retirements', data: q.map((p) => p.value), backgroundColor: q.map((_, i) => i < 4 ? '#f2994a' : '#c8a415'), borderRadius: 8 }] },
      options: { plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true, ticks: { precision: 0 } } } },
    };
  });

  async ngOnInit(): Promise<void> {
    this.load();
    this.l.set(await this.lookupService.load());
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try { this.r.set(await this.api.get<RetirementResponse>('retirements', { months: this.months, ministry_id: this.ministry })); }
    finally { this.loading.set(false); }
  }

  urgency(days: number): string { return days <= 90 ? 'var(--red)' : days <= 180 ? 'var(--orange)' : days <= 365 ? 'var(--gold-500)' : 'var(--green-600)'; }
}
