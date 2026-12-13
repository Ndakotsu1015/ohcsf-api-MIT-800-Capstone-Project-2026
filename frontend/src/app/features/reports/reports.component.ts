import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ChartConfiguration } from 'chart.js';
import { Api, errorMessage } from '../../core/api.service';
import { isoDate } from '../../core/format';
import { LookupService } from '../../core/lookup.service';
import { ChartPoint, Lookups } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { ChartComponent, PALETTE } from '../../shared/chart.component';
import { CountUpDirective } from '../../shared/count-up.directive';
import { IconComponent } from '../../shared/icon.component';
import { PageHeaderComponent } from '../../shared/page-header.component';

interface Summary {
  range: { from: string; to: string };
  totals: Record<'deployments' | 'redeployments' | 'requests' | 'approved' | 'rejected' | 'pending' | 'reported' | 'on_time_pct' | 'avg_days_to_decide' | 'avg_days_to_report' | 'approval_rate', number>;
  monthly: { label: string; deployments: number; redeployments: number; requests: number }[];
  flow: { label: string; inflow: number; outflow: number }[];
  by_category: ChartPoint[]; by_state: ChartPoint[]; by_status: ChartPoint[]; request_reasons: ChartPoint[];
  reporting: { on_time: number; late: number; awaiting: number; overdue: number; by_method: ChartPoint[] };
  coverage: { label: string; staff: number; captured: number; pct: number }[];
}

const STATUS_COLORS: Record<string, string> = { Pending: '#c8a415', Approved: '#2f80ed', Reported: '#12a4a0', Rejected: '#e5484d' };

@Component({
  selector: 'app-reports',
  imports: [FormsModule, IconComponent, PageHeaderComponent, ChartComponent, CountUpDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss',
})
export class ReportsComponent implements OnInit {
  private api = inject(Api);
  private toast = inject(ToastService);
  private lookupSvc = inject(LookupService);
  readonly s = signal<Summary | null>(null);
  readonly l = signal<Lookups | null>(null);
  readonly loading = signal(true);
  readonly exporting = signal('');
  readonly preset = signal('12m');
  readonly presets = [{ k: '30d', l: '30 days' }, { k: '90d', l: 'Quarter' }, { k: 'ytd', l: 'This year' }, { k: '12m', l: '12 months' }, { k: '24m', l: '24 months' }];
  readonly datasets = [
    { k: 'deployments', l: 'Deployments & re-deployments', i: 'send' }, { k: 'requests', l: 'Re-deployment requests', i: 'inbox' },
    { k: 'reporting', l: 'Reporting log', i: 'qr' }, { k: 'enrollment', l: 'Enrollment & biometrics', i: 'fingerprint' },
  ];
  f = { from: '', to: isoDate(), ministry_id: '' };

  readonly kpis = computed(() => {
    const t = this.s()?.totals;
    if (!t) return [];
    return [
      { l: 'Deployments', v: t.deployments, i: 'send', c: 'var(--green-600)' },
      { l: 'Re-deployments', v: t.redeployments, i: 'shuffle', c: 'var(--purple)' },
      { l: 'Requests received', v: t.requests, i: 'inbox', c: 'var(--blue)' },
      { l: 'Approval rate', v: t.approval_rate, i: 'check-circle', c: 'var(--teal)', s: '%', d: 1 },
      { l: 'Avg. days to decide', v: t.avg_days_to_decide, i: 'clock', c: 'var(--gold-500)', d: 1 },
      { l: 'On-time reporting', v: t.on_time_pct, i: 'map-pin', c: 'var(--green-500)', s: '%', d: 1 },
    ];
  });

  readonly monthly = computed<ChartConfiguration | null>(() => {
    const m = this.s()?.monthly;
    if (!m?.length) return null;
    return { type: 'bar', data: { labels: m.map((x) => x.label), datasets: [
      { label: 'Deployments', data: m.map((x) => x.deployments), backgroundColor: '#008751', borderRadius: 6, stack: 's' },
      { label: 'Re-deployments', data: m.map((x) => x.redeployments), backgroundColor: '#8b5cf6', borderRadius: 6, stack: 's' },
      { type: 'line', label: 'Requests', data: m.map((x) => x.requests), borderColor: '#2f80ed', backgroundColor: 'rgba(47,128,237,.12)', tension: .4, pointRadius: 3, fill: true } as any,
    ] }, options: { plugins: { legend: { position: 'bottom' } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, beginAtZero: true } } } };
  });

  readonly flow = computed<ChartConfiguration | null>(() => {
    const f = this.s()?.flow;
    if (!f?.length) return null;
    return { type: 'bar', data: { labels: f.map((x) => x.label), datasets: [
      { label: 'Inflow', data: f.map((x) => x.inflow), backgroundColor: '#00a86b', borderRadius: 6 },
      { label: 'Outflow', data: f.map((x) => -x.outflow), backgroundColor: '#f2994a', borderRadius: 6 },
    ] }, options: { indexAxis: 'y', plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${Math.abs(c.parsed.x ?? 0)}` } } },
      scales: { x: { stacked: true, ticks: { callback: (v) => Math.abs(+v) } }, y: { stacked: true, grid: { display: false } } } } };
  });

  readonly status = computed(() => this.doughnut(this.s()?.by_status, (p) => STATUS_COLORS[p.label]));
  readonly category = computed(() => this.doughnut(this.s()?.by_category));
  readonly reasons = computed<ChartConfiguration | null>(() => {
    const r = this.s()?.request_reasons;
    if (!r?.length) return null;
    return { type: 'polarArea', data: { labels: r.map((x) => x.label), datasets: [{ data: r.map((x) => x.value), backgroundColor: r.map((_, i) => PALETTE[i % PALETTE.length] + 'cc') }] },
      options: { plugins: { legend: { position: 'right' } }, scales: { r: { ticks: { display: false } } } } };
  });
  readonly states = computed<ChartConfiguration | null>(() => {
    const r = this.s()?.by_state;
    if (!r?.length) return null;
    return { type: 'bar', data: { labels: r.map((x) => x.label), datasets: [{ label: 'Officers posted', data: r.map((x) => x.value), backgroundColor: r.map((_, i) => i === 0 ? '#008751' : '#34c38f'), borderRadius: 8 }] },
      options: { plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true } } } };
  });
  readonly reporting = computed<ChartConfiguration | null>(() => {
    const r = this.s()?.reporting;
    if (!r) return null;
    return { type: 'doughnut', data: { labels: ['On time', 'Late', 'Awaiting', 'Overdue'], datasets: [{ data: [r.on_time, r.late, r.awaiting, r.overdue], backgroundColor: ['#00a86b', '#f2994a', '#2f80ed', '#e5484d'], borderWidth: 0 }] },
      options: { cutout: '68%', plugins: { legend: { position: 'bottom' } } } as any };
  });

  async ngOnInit(): Promise<void> {
    this.applyPreset('12m', false);
    this.load();
    this.l.set(await this.lookupSvc.load());
  }

  applyPreset(k: string, reload = true): void {
    this.preset.set(k);
    const now = new Date();
    const from = new Date(now);
    if (k === '30d') from.setDate(now.getDate() - 30);
    else if (k === '90d') from.setDate(now.getDate() - 90);
    else if (k === 'ytd') from.setMonth(0, 1);
    else { from.setMonth(now.getMonth() - (k === '24m' ? 23 : 11), 1); }
    this.f.from = isoDate(from);
    this.f.to = isoDate(now);
    if (reload) this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try { this.s.set(await this.api.get<Summary>('reports/summary', this.f)); }
    catch (e) { this.toast.error('Could not load report', errorMessage(e)); }
    finally { this.loading.set(false); }
  }

  async export(dataset: string): Promise<void> {
    this.exporting.set(dataset);
    try {
      await this.api.download('reports/export', { ...this.f, dataset }, `ohcsf-${dataset}-${this.f.from}-to-${this.f.to}.csv`);
      this.toast.success('Export ready', 'CSV download started.');
    } catch (e) { this.toast.error('Export failed', errorMessage(e)); }
    finally { this.exporting.set(''); }
  }

  print(): void { window.print(); }

  ministryName(): string {
    return this.l()?.ministries.find((m) => String(m.id) === String(this.f.ministry_id))?.name ?? 'All MDAs';
  }

  private doughnut(points: ChartPoint[] | undefined, color?: (p: ChartPoint) => string | undefined): ChartConfiguration | null {
    if (!points?.length) return null;
    return { type: 'doughnut', data: { labels: points.map((p) => p.label), datasets: [{ data: points.map((p) => p.value), backgroundColor: points.map((p, i) => color?.(p) ?? PALETTE[i % PALETTE.length]), borderWidth: 0 }] },
      options: { cutout: '64%', plugins: { legend: { position: 'bottom' } } } as any };
  }
}
