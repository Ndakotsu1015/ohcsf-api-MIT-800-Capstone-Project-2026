import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../core/api.service';
import { date, timeAgo } from '../../core/format';
import { AvatarComponent } from '../../shared/avatar.component';
import { IconComponent } from '../../shared/icon.component';
import { StatusBadgeComponent } from '../../shared/status-badge.component';

interface Officer { name: string; gender: string; photo_url: string | null; ippis_masked: string; grade_level: string | null; designation: string | null; seed: number }
interface Result {
  valid: boolean; kind?: 'officer' | 'deployment' | 'request'; message?: string;
  data?: Officer & {
    ref_no?: string; type?: string; status?: string; officer?: Officer; from?: string | null; to?: string | null; state?: string | null; duty_station?: string | null;
    effective_date?: string; reporting_deadline?: string; issued_at?: string; reported_at?: string | null; preferred?: string; submitted_at?: string;
    ministry?: string; employment_status?: string; enrollment_status?: string; biometrics?: boolean;
    timeline?: { stage: string; title: string; created_at: string }[];
  };
}

/** Public page behind every QR code: confirms authenticity without exposing personal data. */
@Component({
  selector: 'app-verify',
  imports: [FormsModule, RouterLink, IconComponent, AvatarComponent, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './verify.component.html',
  styleUrl: './verify.component.scss',
})
export class VerifyComponent {
  private api = inject(Api);
  private router = inject(Router);
  readonly token = input<string>();
  readonly ref = input<string>();
  readonly result = signal<Result | null>(null);
  readonly loading = signal(false);
  readonly checkedAt = signal(new Date());
  readonly date = date;
  readonly timeAgo = timeAgo;
  q = '';

  constructor() {
    effect(() => {
      const t = this.token(), r = this.ref();
      if (t) this.run(`public/verify/${t}`);
      else if (r) { this.q = r; this.run('public/track', { ref: r }); }
      else this.result.set(null);
    });
  }

  private async run(url: string, query?: Record<string, string>): Promise<void> {
    this.loading.set(true);
    this.result.set(null);
    const started = Date.now();
    let res: Result;
    try { res = await this.api.get<Result>(url, query); }
    catch (e) { res = { valid: false, message: errorMessage(e) }; }
    // Let the scanning animation play briefly so the result feels deliberate.
    await new Promise((r) => setTimeout(r, Math.max(0, 900 - (Date.now() - started))));
    this.checkedAt.set(new Date());
    this.result.set(res);
    this.loading.set(false);
  }

  track(): void {
    const ref = this.q.trim().toUpperCase();
    if (ref) this.router.navigate(['/track'], { queryParams: { ref } });
  }

  officer(): Officer | undefined {
    const r = this.result();
    return r?.kind === 'officer' ? r.data : r?.data?.officer;
  }
}
