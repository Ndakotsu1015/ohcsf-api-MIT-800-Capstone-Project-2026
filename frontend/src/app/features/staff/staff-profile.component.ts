import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Api, errorMessage } from '../../core/api.service';
import { Auth } from '../../core/auth.service';
import { date, daysUntil, naira } from '../../core/format';
import { Employee } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { AvatarComponent, EmptyComponent, IconComponent, ModalComponent, StatusBadgeComponent } from '../../shared';
import { IdCardComponent } from '../../shared/id-card.component';

type Tab = 'overview' | 'career' | 'leave' | 'training' | 'promotions' | 'appraisals' | 'idcard';

@Component({
  selector: 'app-staff-profile',
  imports: [IdCardComponent, RouterLink, IconComponent, AvatarComponent, StatusBadgeComponent, EmptyComponent, ModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './staff-profile.component.html',
  styleUrl: './staff-profile.component.scss',
})
export class StaffProfileComponent implements OnInit {
  /** Route param; absent on /me. */
  readonly id = input<string>();
  private api = inject(Api);
  private http = inject(HttpClient);
  private router = inject(Router);
  private toast = inject(ToastService);
  readonly auth = inject(Auth);

  readonly e = signal<Employee | null>(null);
  readonly tab = signal<Tab>('overview');
  readonly uploading = signal(false);
  readonly confirmDelete = signal(false);
  readonly notFound = signal(false);
  readonly date = date;
  readonly naira = naira;

  readonly tabs: { key: Tab; label: string; icon: string }[] = [
    { key: 'overview', label: 'Overview', icon: 'user' },
    { key: 'career', label: 'Deployments', icon: 'shuffle' },
    { key: 'idcard', label: 'QR ID card', icon: 'qr' },
    { key: 'leave', label: 'Leave', icon: 'calendar' },
    { key: 'training', label: 'Training', icon: 'graduation' },
    { key: 'promotions', label: 'Promotions', icon: 'trending' },
    { key: 'appraisals', label: 'APER', icon: 'star' },
  ];

  readonly serviceProgress = computed(() => {
    const e = this.e(); if (!e) return 0;
    const start = new Date(e.date_of_first_appointment).getTime(), end = new Date(e.retirement_date).getTime();
    return Math.min(100, Math.max(0, ((Date.now() - start) / (end - start)) * 100));
  });
  readonly daysToRetire = computed(() => (this.e() ? daysUntil(this.e()!.retirement_date) : 0));
  readonly leaveUsed = computed(() => (this.e()?.leave_requests ?? [])
    .filter((l) => l.status === 'Approved' && l.start_date.startsWith(String(new Date().getFullYear())) && l.leave_type?.name === 'Annual Leave')
    .reduce((s, l) => s + l.days, 0));
  readonly annualAllowance = computed(() => ((this.e()?.grade_level?.level ?? 1) >= 7 ? 30 : 21));
  readonly latestAper = computed(() => [...(this.e()?.appraisals ?? [])].sort((a, b) => b.year - a.year)[0]);
  readonly canEdit = computed(() => this.auth.canManageStaff());

  async ngOnInit(): Promise<void> {
    const id = this.id() ?? this.auth.user()?.employee_id;
    if (!id) { this.notFound.set(true); return; }
    try {
      this.e.set((await this.api.get<{ data: Employee }>(`employees/${id}`)).data);
    } catch {
      this.notFound.set(true);
    }
  }

  async upload(ev: Event): Promise<void> {
    const file = (ev.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('photo', file);
    this.uploading.set(true);
    try {
      const res = await firstValueFrom(this.http.post<{ data: Employee }>(`/api/employees/${this.e()!.id}/photo`, fd));
      this.e.update((e) => ({ ...e!, photo: res.data.photo, photo_url: res.data.photo_url }));
      this.toast.success('Passport photograph updated');
    } catch (err) {
      this.toast.error('Upload failed', errorMessage(err));
    } finally {
      this.uploading.set(false);
    }
  }

  async remove(): Promise<void> {
    try {
      await this.api.delete(`employees/${this.e()!.id}`);
      this.toast.success('Officer record archived');
      this.router.navigateByUrl('/staff');
    } catch (err) {
      this.toast.error('Could not delete', errorMessage(err));
    }
  }

  scoreColor(s: number): string { return s >= 80 ? 'var(--green-600)' : s >= 60 ? 'var(--gold-500)' : 'var(--red)'; }
}
