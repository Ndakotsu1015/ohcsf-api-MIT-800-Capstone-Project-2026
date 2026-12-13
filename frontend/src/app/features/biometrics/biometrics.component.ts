import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../core/api.service';
import { Auth } from '../../core/auth.service';
import { BiometricDeviceService, FingerCapture } from '../../core/biometric-device.service';
import { date, timeAgo } from '../../core/format';
import { Employee } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { EmployeePickerComponent, IconComponent, PageHeaderComponent, PickedEmployee, StatCardComponent, StatusBadgeComponent } from '../../shared';
import { AvatarComponent } from '../../shared/avatar.component';
import { FingerprintComponent, ScanState } from '../../shared/fingerprint.component';
import { IdCardComponent } from '../../shared/id-card.component';
import { FaceCaptureComponent } from './face-capture.component';

const LEFT = ['L5', 'L4', 'L3', 'L2', 'L1'];
const RIGHT = ['R1', 'R2', 'R3', 'R4', 'R5'];
const NAMES: Record<string, string> = { R1: 'Right thumb', R2: 'Right index', R3: 'Right middle', R4: 'Right ring', R5: 'Right little', L1: 'Left thumb', L2: 'Left index', L3: 'Left middle', L4: 'Left ring', L5: 'Left little' };

@Component({
  selector: 'app-biometrics',
  imports: [RouterLink, IconComponent, PageHeaderComponent, EmployeePickerComponent, StatusBadgeComponent, StatCardComponent, AvatarComponent, FingerprintComponent, FaceCaptureComponent, IdCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './biometrics.component.html',
  styleUrl: './biometrics.component.scss',
})
export class BiometricsComponent implements OnInit {
  private api = inject(Api);
  readonly toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  readonly device = inject(BiometricDeviceService);
  readonly auth = inject(Auth);
  readonly left = LEFT;
  readonly right = RIGHT;
  readonly names = NAMES;
  readonly date = date;
  readonly timeAgo = timeAgo;

  readonly mode = signal<'capture' | 'verify'>('capture');
  readonly picked = signal<PickedEmployee | null>(null);
  readonly officer = signal<Employee | null>(null);
  readonly loadingOfficer = signal(false);
  readonly step = signal(1);
  readonly face = signal<string | null>(null);
  readonly caps = signal<Record<string, FingerCapture>>({});
  readonly active = signal('R1');
  readonly scan = signal<ScanState>('idle');
  readonly auto = signal(false);
  readonly saving = signal(false);
  readonly done = signal(false);
  readonly stats = signal<{ coverage_pct: number; biometrics: number; avg_quality: number; verifications_today: number; pending: number } | null>(null);

  // verification
  readonly vFinger = signal('R1');
  readonly vState = signal<ScanState>('idle');
  readonly vScore = signal<number | null>(null);
  readonly vMatched = signal<boolean | null>(null);

  readonly count = computed(() => Object.keys(this.caps()).length);
  readonly avgQuality = computed(() => {
    const v = Object.values(this.caps());
    return v.length ? Math.round(v.reduce((a, c) => a + c.quality, 0) / v.length) : 0;
  });
  readonly enrolledFingers = computed(() => new Set((this.officer()?.biometric?.fingers ?? []).map((f) => f.finger)));
  readonly steps = ['Officer', 'Face', 'Fingerprints', 'Review'];

  async ngOnInit(): Promise<void> {
    const qp = this.route.snapshot.queryParamMap;
    if (qp.get('mode') === 'verify') this.mode.set('verify');
    const id = Number(qp.get('employee'));
    if (id) await this.loadOfficer(id);
    this.loadStats();
  }

  async loadStats(): Promise<void> {
    this.stats.set(await this.api.get('enrollment/stats'));
  }

  setMode(m: 'capture' | 'verify'): void {
    this.mode.set(m);
    this.router.navigate([], { queryParams: { mode: m === 'verify' ? 'verify' : null }, queryParamsHandling: 'merge', replaceUrl: true });
    this.resetVerify();
  }

  async pick(p: PickedEmployee | null): Promise<void> {
    this.picked.set(p);
    if (p) await this.loadOfficer(p.id); else this.officer.set(null);
  }

  async loadOfficer(id: number): Promise<void> {
    this.loadingOfficer.set(true);
    try {
      const r = await this.api.get<{ data: Employee }>(`employees/${id}`);
      this.officer.set(r.data);
      this.reset();
      this.router.navigate([], { queryParams: { employee: id }, queryParamsHandling: 'merge', replaceUrl: true });
    } catch (e) { this.toast.error('Could not load officer', errorMessage(e)); }
    finally { this.loadingOfficer.set(false); }
  }

  reset(): void {
    this.step.set(this.officer() ? 2 : 1);
    this.face.set(null);
    this.caps.set({});
    this.active.set('R1');
    this.scan.set('idle');
    this.done.set(false);
    this.resetVerify();
  }

  clearOfficer(): void {
    this.officer.set(null);
    this.picked.set(null);
    this.step.set(1);
    this.router.navigate([], { queryParams: { employee: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  go(n: number): void {
    if (n === 1) return this.clearOfficer();
    if (n >= 2 && !this.officer()) return;
    if (n === 4 && this.count() < 2) { this.toast.info('Capture at least two fingers (both thumbs recommended).'); return; }
    this.step.set(n);
  }

  selectFinger(f: string): void {
    if (this.scan() === 'scanning') return;
    this.active.set(f);
    this.scan.set(this.caps()[f] ? 'done' : 'idle');
  }

  async scanFinger(f = this.active()): Promise<void> {
    this.active.set(f);
    this.scan.set('scanning');
    const res = await this.device.capture(f);
    if (res.quality < 70 && Math.random() < 0.5) {
      this.scan.set('fail');
      this.toast.info(`Low quality on the ${NAMES[f].toLowerCase()} (${res.quality}). Clean the sensor and rescan.`);
      return;
    }
    this.caps.update((c) => ({ ...c, [f]: res }));
    this.scan.set('done');
  }

  /** Capture a sequence of fingers automatically, moving to the next finger each time. */
  async scanSequence(fingers: string[]): Promise<void> {
    this.auto.set(true);
    for (const f of fingers) {
      if (!this.auto()) break;
      if (this.caps()[f]) continue;
      let tries = 0;
      do { await this.scanFinger(f); tries++; } while (this.scan() === 'fail' && tries < 3 && this.auto());
      await new Promise((r) => setTimeout(r, 350));
    }
    this.auto.set(false);
  }

  removeFinger(f: string): void {
    this.caps.update((c) => { const n = { ...c }; delete n[f]; return n; });
    if (this.active() === f) this.scan.set('idle');
  }

  async submit(): Promise<void> {
    const o = this.officer();
    if (!o) return;
    this.saving.set(true);
    try {
      const caps = Object.values(this.caps());
      await this.api.post(`employees/${o.id}/biometrics`, {
        fingers: caps.map((c) => ({ finger: c.finger, quality: c.quality })),
        template: caps.map((c) => c.template).join('|'),
        face_image: this.face(),
        device: this.device.deviceName(),
      });
      this.done.set(true);
      this.toast.success('Biometrics captured', `${o.first_name} ${o.last_name} is now enrolled.`);
      const r = await this.api.get<{ data: Employee }>(`employees/${o.id}`);
      this.officer.set(r.data);
      this.loadStats();
    } catch (e) {
      this.toast.error('Could not save biometrics', errorMessage(e));
    } finally { this.saving.set(false); }
  }

  resetVerify(): void {
    this.vState.set('idle');
    this.vScore.set(null);
    this.vMatched.set(null);
    const first = this.officer()?.biometric?.fingers?.[0]?.finger;
    if (first) this.vFinger.set(first);
  }

  async verify(): Promise<void> {
    const o = this.officer();
    if (!o?.biometric) return;
    this.vState.set('scanning');
    this.vMatched.set(null);
    const score = await this.device.match(this.vFinger(), this.enrolledFingers().has(this.vFinger()));
    try {
      const r = await this.api.post<{ matched: boolean; score: number; message: string }>(`employees/${o.id}/biometrics/verify`, { finger: this.vFinger(), score });
      this.vScore.set(r.score);
      this.vMatched.set(r.matched);
      this.vState.set(r.matched ? 'done' : 'fail');
      r.matched ? this.toast.success('Identity confirmed', r.message) : this.toast.error('No match', r.message);
    } catch (e) {
      this.vState.set('fail');
      this.toast.error('Verification failed', errorMessage(e));
    }
  }

  qualityLabel(q: number): string {
    return q >= 85 ? 'Excellent' : q >= 75 ? 'Good' : q >= 65 ? 'Fair' : 'Poor';
  }
}
