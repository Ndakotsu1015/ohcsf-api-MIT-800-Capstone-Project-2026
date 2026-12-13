import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ChartConfiguration } from 'chart.js';
import { Api } from '../../core/api.service';
import { Auth } from '../../core/auth.service';
import { date, daysUntil, timeAgo } from '../../core/format';
import { ChartPoint, Circular, Deployment, Employee } from '../../core/models';
import { AvatarComponent, ChartComponent, CountUpDirective, IconComponent, PALETTE, StatCardComponent, StatusBadgeComponent } from '../../shared';

interface Dashboard {
  totals: { staff: number; active: number; on_leave: number; ministries: number; agencies: number; retiring_12m: number; trainings_running: number; female_pct: number;
    biometric_pct: number; enrolled: number; deployments_ytd: number; redeployments_ytd: number; awaiting_report: number; overdue_report: number; reported_today: number; on_time_pct: number };
  pending: { deployments: number; requests: number; enrollment: number; leave: number; promotions: number };
  by_gender: ChartPoint[]; by_zone: ChartPoint[]; by_cadre: ChartPoint[]; by_grade_category: ChartPoint[]; by_grade_level: ChartPoint[];
  by_age: ChartPoint[]; by_ministry: ChartPoint[]; leave_by_type: ChartPoint[];
  deployment_trend: { label: string; deployments: number; redeployments: number; reported: number }[];
  deployment_status: ChartPoint[];
  recent_deployments: Deployment[];
  upcoming_retirements: Employee[];
  recent_activity: { id: number; action: string; description: string; created_at: string; user?: { name: string; role: string } }[];
  circulars: Circular[];
}

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, IconComponent, AvatarComponent, ChartComponent, StatCardComponent, StatusBadgeComponent, CountUpDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  private api = inject(Api);
  readonly auth = inject(Auth);
  readonly d = signal<Dashboard | null>(null);
  readonly date = date;
  readonly timeAgo = timeAgo;
  readonly daysUntil = daysUntil;

  readonly greeting = (() => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 16 ? 'Good afternoon' : 'Good evening'; })();
  readonly today = new Date().toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  readonly gradeChart = computed<ChartConfiguration | null>(() => {
    const d = this.d(); if (!d) return null;
    return {
      type: 'bar',
      data: { labels: d.by_grade_level.map((p) => p.label), datasets: [{ label: 'Officers', data: d.by_grade_level.map((p) => p.value), borderRadius: 8, borderSkipped: false,
        backgroundColor: d.by_grade_level.map((_, i) => i >= 13 ? '#c8a415' : i >= 6 ? '#008751' : '#34c38f') }] },
      options: { plugins: { legend: { display: false } }, scales: { x: { grid: { display: false } }, y: { beginAtZero: true } } },
    };
  });

  readonly zoneChart = computed<ChartConfiguration | null>(() => {
    const d = this.d(); if (!d) return null;
    return {
      type: 'doughnut',
      data: { labels: d.by_zone.map((p) => p.label), datasets: [{ data: d.by_zone.map((p) => p.value), backgroundColor: PALETTE, borderWidth: 0, hoverOffset: 10 }] },
      options: { cutout: '68%', plugins: { legend: { position: 'right' } } } as any,
    };
  });

  readonly trendChart = computed<ChartConfiguration | null>(() => {
    const d = this.d(); if (!d) return null;
    const t = d.deployment_trend;
    return {
      type: 'bar',
      data: { labels: t.map((p) => p.label), datasets: [
        { label: 'Deployments', data: t.map((p) => p.deployments), backgroundColor: '#008751', borderRadius: 6, stack: 'm' },
        { label: 'Re-deployments', data: t.map((p) => p.redeployments), backgroundColor: '#8b5cf6', borderRadius: 6, stack: 'm' },
        { type: 'line', label: 'Reported for duty', data: t.map((p) => p.reported), borderColor: '#c8a415', backgroundColor: 'rgba(200,164,21,.12)', tension: .4, pointRadius: 3, fill: false } as any,
      ] },
      options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } } } },
    };
  });

  readonly statusChart = computed<ChartConfiguration | null>(() => {
    const d = this.d(); if (!d?.deployment_status.length) return null;
    const colors: Record<string, string> = { Pending: '#c8a415', Approved: '#2f80ed', Reported: '#12a4a0', Rejected: '#e5484d' };
    return {
      type: 'doughnut',
      data: { labels: d.deployment_status.map((p) => p.label), datasets: [{ data: d.deployment_status.map((p) => p.value), backgroundColor: d.deployment_status.map((p) => colors[p.label] ?? '#7a8a83'), borderWidth: 0, hoverOffset: 10 }] },
      options: { cutout: '70%', plugins: { legend: { position: 'bottom' } } } as any,
    };
  });

  readonly ministryChart = computed<ChartConfiguration | null>(() => {
    const d = this.d(); if (!d) return null;
    return {
      type: 'bar',
      data: { labels: d.by_ministry.map((p) => p.label), datasets: [{ label: 'Officers', data: d.by_ministry.map((p) => p.value), backgroundColor: '#00a86b', borderRadius: 6, barThickness: 14 }] },
      options: { indexAxis: 'y', plugins: { legend: { display: false }, tooltip: { callbacks: { title: (i: any) => d.by_ministry[i[0].dataIndex].name ?? '' } } }, scales: { x: { beginAtZero: true }, y: { grid: { display: false } } } } as any,
    };
  });

  readonly ageChart = computed<ChartConfiguration | null>(() => {
    const d = this.d(); if (!d) return null;
    return {
      type: 'polarArea',
      data: { labels: d.by_age.map((p) => p.label), datasets: [{ data: d.by_age.map((p) => p.value), backgroundColor: PALETTE.map((c) => c + 'cc'), borderWidth: 0 }] },
      options: { plugins: { legend: { position: 'bottom' } }, scales: { r: { ticks: { display: false } } } } as any,
    };
  });

  readonly leaveChart = computed<ChartConfiguration | null>(() => {
    const d = this.d(); if (!d || !d.leave_by_type.length) return null;
    return {
      type: 'pie',
      data: { labels: d.leave_by_type.map((p) => p.label), datasets: [{ data: d.leave_by_type.map((p) => p.value), backgroundColor: d.leave_by_type.map((p, i) => p.color || PALETTE[i]), borderWidth: 2, borderColor: 'transparent' }] },
      options: { plugins: { legend: { position: 'bottom' } } },
    };
  });

  readonly gender = computed(() => {
    const d = this.d(); if (!d) return { male: 0, female: 0 };
    const f = d.by_gender.find((g) => g.label === 'Female')?.value ?? 0;
    const m = d.by_gender.find((g) => g.label === 'Male')?.value ?? 0;
    return { male: m, female: f, fpct: Math.round((f / Math.max(1, f + m)) * 100) };
  });

  readonly categories = computed(() => {
    const d = this.d(); if (!d) return [];
    const total = d.by_grade_category.reduce((s, p) => s + p.value, 0) || 1;
    const order = ['Junior', 'Senior', 'Management'];
    return [...d.by_grade_category].sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label))
      .map((p, i) => ({ ...p, pct: Math.round((p.value / total) * 100), color: ['#34c38f', '#008751', '#c8a415'][i % 3] }));
  });

  async ngOnInit(): Promise<void> {
    this.d.set(await this.api.get<Dashboard>('dashboard'));
  }

  actionIcon(a: string): string {
    return ({ created: 'plus', updated: 'edit', deleted: 'trash', approved: 'check-circle', rejected: 'x-circle', login: 'key' } as Record<string, string>)[a] ?? 'activity';
  }
}
