import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Api, errorMessage, Query } from '../../core/api.service';
import { Auth } from '../../core/auth.service';
import { BiometricDeviceService } from '../../core/biometric-device.service';
import { date, daysUntil, timeAgo } from '../../core/format';
import { Deployment, Employee, Paginated, ReportingLog } from '../../core/models';
import { verifyUrl } from '../../core/print';
import { ToastService } from '../../core/toast.service';
import { EmptyComponent, IconComponent, PageHeaderComponent, PaginatorComponent, SkeletonRowsComponent, StatCardComponent, StatusBadgeComponent } from '../../shared';
import { AvatarComponent } from '../../shared/avatar.component';
import { FingerprintComponent, ScanState } from '../../shared/fingerprint.component';
import { OfficerCellComponent } from '../../shared/officer-cell.component';
import { QrCodeComponent } from '../../shared/qr-code.component';
import { QrScannerComponent } from '../../shared/qr-scanner.component';
import { DeploymentDetailComponent } from '../deployments/deployment-detail.component';

interface Resolved { source: 'letter' | 'id_card'; employee: Employee & { biometric?: { fingers: { finger: string }[] } | null }; deployment: Deployment | null; can_report: boolean; require_biometric: boolean }
interface Stats { today: number; this_month: number; on_time_pct: number; awaiting: number; overdue: number }

@Component({
  selector: 'app-reporting',
  imports: [FormsModule, RouterLink, IconComponent, PageHeaderComponent, PaginatorComponent, StatusBadgeComponent, EmptyComponent, SkeletonRowsComponent, StatCardComponent,
    AvatarComponent, FingerprintComponent, OfficerCellComponent, QrCodeComponent, QrScannerComponent, DeploymentDetailComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reporting.component.html',
  styleUrl: './reporting.component.scss',
})
export class ReportingComponent implements OnInit {
  private api = inject(Api);
  readonly toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  private device = inject(BiometricDeviceService);
  readonly auth = inject(Auth);
  readonly desk = computed(() => this.auth.canManageStaff() || this.auth.canApprove());
  private scanner = viewChild(QrScannerComponent);

  readonly stats = signal<Stats | null>(null);
  readonly tab = signal<'log' | 'awaiting'>('log');
  readonly logs = signal<Paginated<ReportingLog> | null>(null);
  readonly awaiting = signal<Paginated<Deployment> | null>(null);
  readonly loading = signal(true);
  readonly resolving = signal(false);
  readonly result = signal<Resolved | null>(null);
  readonly scanError = signal('');
  readonly logging = signal(false);
  readonly logged = signal<ReportingLog | null>(null);
  readonly bioState = signal<ScanState>('idle');
  readonly bioOk = signal(false);
  readonly open = signal<number | null>(null);
  readonly mine = signal<Deployment | null>(null);
  readonly date = date;
  readonly timeAgo = timeAgo;
  readonly verifyUrl = verifyUrl;

  f: Query = { method: '', on_time: '', search: '', page: 1 };
  remarks = '';
  private timer?: ReturnType<typeof setTimeout>;

  ngOnInit(): void {
    this.loadLogs();
    if (this.desk()) {
      this.loadStats();
      this.loadAwaiting();
      const code = this.route.snapshot.queryParamMap.get('code');
      if (code) this.resolve(code);
    } else {
      this.loadMine();
    }
  }

  async loadStats(): Promise<void> { this.stats.set(await this.api.get<Stats>('reporting-logs/stats')); }

  async loadLogs(page?: number): Promise<void> {
    if (page) this.f['page'] = page;
    this.loading.set(true);
    try { this.logs.set(await this.api.get<Paginated<ReportingLog>>('reporting-logs', { ...this.f, per_page: 10 })); }
    finally { this.loading.set(false); }
  }

  async loadAwaiting(page = 1): Promise<void> {
    this.awaiting.set(await this.api.get<Paginated<Deployment>>('deployments', { status: 'Approved', sort: 'effective_date', per_page: 10, page }));
  }

  async loadMine(): Promise<void> {
    const r = await this.api.get<Paginated<Deployment>>('deployments', { status: 'Approved', per_page: 1 });
    this.mine.set(r.data[0] ?? null);
  }

  searchChanged(): void { clearTimeout(this.timer); this.timer = setTimeout(() => this.loadLogs(1), 300); }

  async resolve(code: string): Promise<void> {
    this.resolving.set(true);
    this.scanError.set('');
    this.result.set(null);
    this.logged.set(null);
    this.bioState.set('idle');
    this.bioOk.set(false);
    this.remarks = '';
    try {
      this.result.set(await this.api.post<Resolved>('reporting-logs/resolve', { code }));
    } catch (e) {
      this.scanError.set(errorMessage(e));
      this.toast.error('Not recognised', errorMessage(e));
    } finally { this.resolving.set(false); }
  }

  scanAgain(): void {
    this.result.set(null);
    this.logged.set(null);
    this.scanError.set('');
    this.scanner()?.reset();
  }

  async verifyFinger(): Promise<void> {
    const r = this.result();
    if (!r?.employee.biometric) return;
    const finger = r.employee.biometric.fingers[0]?.finger ?? 'R1';
    this.bioState.set('scanning');
    const score = await this.device.match(finger, true);
    try {
      const v = await this.api.post<{ matched: boolean; score: number }>(`employees/${r.employee.id}/biometrics/verify`, { finger, score });
      this.bioOk.set(v.matched);
      this.bioState.set(v.matched ? 'done' : 'fail');
    } catch { this.bioState.set('fail'); }
  }

  async confirm(): Promise<void> {
    const r = this.result();
    if (!r?.deployment) return;
    this.logging.set(true);
    try {
      const method = this.bioOk() ? 'Biometric' : r.source === 'letter' || r.source === 'id_card' ? 'QR Scan' : 'Manual';
      const res = await this.api.post<{ data: ReportingLog; message: string }>('reporting-logs', { deployment_id: r.deployment.id, method, remarks: this.remarks || null });
      this.logged.set(res.data);
      this.toast.success('Reporting logged', `${r.employee.first_name} ${r.employee.last_name} has assumed duty.`);
      this.loadLogs(1);
      this.loadStats();
      this.loadAwaiting();
    } catch (e) {
      this.toast.error('Could not log reporting', errorMessage(e));
    } finally { this.logging.set(false); }
  }

  manual(d: Deployment): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    this.resolve(d.ref_no);
  }

  due(d: Deployment | null | undefined): { text: string; cls: string } | null {
    if (!d?.reporting_deadline) return null;
    const n = daysUntil(d.reporting_deadline);
    return n < 0 ? { text: `${-n} day${n === -1 ? '' : 's'} past the deadline`, cls: 'late' } : { text: n === 0 ? 'Deadline is today' : `${n} day${n === 1 ? '' : 's'} before the deadline`, cls: n <= 3 ? 'soon' : 'ok' };
  }
}
