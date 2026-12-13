import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, errorMessage, fieldErrors, Query } from '../../core/api.service';
import { Auth } from '../../core/auth.service';
import { date, naira } from '../../core/format';
import { Paginated, Training } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { EmptyComponent, IconComponent, ModalComponent, PageHeaderComponent, PaginatorComponent, StatusBadgeComponent } from '../../shared';

export const TRAINING_CATEGORIES = ['Administration', 'Digital Skills', 'Ethics', 'Finance & Payroll', 'Inclusion', 'Leadership', 'Performance', 'Policy & Planning', 'Procurement', 'Project Management', 'Promotion', 'Service Delivery', 'Welfare'];
export const PROVIDERS = ['Administrative Staff College of Nigeria (ASCON)', 'Public Service Institute of Nigeria (PSIN)', 'Federal Training Centre, Lagos', 'Federal Training Centre, Kaduna', 'Federal Training Centre, Enugu', 'Bureau of Public Procurement (BPP)', 'NITDA Academy', 'Galaxy Backbone', 'Centre for Management Development (CMD)', 'National Institute for Policy and Strategic Studies (NIPSS)'];

@Component({
  selector: 'app-trainings',
  imports: [FormsModule, RouterLink, IconComponent, PageHeaderComponent, PaginatorComponent, StatusBadgeComponent, EmptyComponent, ModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './trainings.component.html',
  styleUrl: './trainings.component.scss',
})
export class TrainingsComponent implements OnInit {
  private api = inject(Api);
  private toast = inject(ToastService);
  readonly auth = inject(Auth);
  readonly page = signal<Paginated<Training> | null>(null);
  readonly loading = signal(true);
  readonly creating = signal(false);
  readonly saving = signal(false);
  readonly errors = signal<Record<string, string>>({});
  readonly date = date;
  readonly naira = naira;
  readonly categories = TRAINING_CATEGORIES;
  readonly providers = PROVIDERS;
  f: Query = { status: '', category: '', search: '', page: 1 };
  form: Record<string, any> = {};
  private timer?: ReturnType<typeof setTimeout>;

  ngOnInit(): void { this.load(); }

  async load(page?: number): Promise<void> {
    if (page) this.f['page'] = page;
    this.loading.set(true);
    try { this.page.set(await this.api.get<Paginated<Training>>('trainings', { ...this.f, per_page: 12 })); }
    finally { this.loading.set(false); }
  }
  setStatus(s: string): void { this.f['status'] = s; this.load(1); }
  searchChanged(): void { clearTimeout(this.timer); this.timer = setTimeout(() => this.load(1), 300); }

  icon(c: string): string {
    return ({ Leadership: 'award', 'Digital Skills': 'globe', 'Finance & Payroll': 'wallet', Procurement: 'briefcase', 'Policy & Planning': 'landmark', Administration: 'file', 'Service Delivery': 'sparkles', Performance: 'target', Ethics: 'shield', Inclusion: 'users', 'Project Management': 'layers', Promotion: 'trending', Welfare: 'heart' } as Record<string, string>)[c] ?? 'graduation';
  }
  days(t: Training): number { return Math.round((+new Date(t.end_date) - +new Date(t.start_date)) / 864e5) + 1; }

  openCreate(): void {
    this.form = { mode: 'Physical', status: 'Planned', capacity: 30, category: 'Leadership', provider: PROVIDERS[0], cost_per_head: 150000 };
    this.errors.set({});
    this.creating.set(true);
  }

  async save(): Promise<void> {
    this.saving.set(true);
    try {
      await this.api.post('trainings', this.form);
      this.toast.success('Training programme created');
      this.creating.set(false);
      this.load(1);
    } catch (e) {
      this.errors.set(fieldErrors(e));
      this.toast.error('Could not save', errorMessage(e));
    } finally { this.saving.set(false); }
  }
}
