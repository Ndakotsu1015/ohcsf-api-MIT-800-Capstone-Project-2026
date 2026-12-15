import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, errorMessage, fieldErrors, Query } from '../../core/api.service';
import { Auth } from '../../core/auth.service';
import { timeAgo } from '../../core/format';
import { LookupService } from '../../core/lookup.service';
import { Lookups, Paginated, User } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { AvatarComponent, EmployeePickerComponent, EmptyComponent, IconComponent, ModalComponent, PageHeaderComponent, PaginatorComponent, PickedEmployee } from '../../shared';

export const ROLES: { key: User['role']; label: string; color: string; desc: string }[] = [
  { key: 'super_admin', label: 'System Administrator', color: 'var(--red)', desc: 'Full access, users, audit trail' },
  { key: 'hocsf', label: 'Head of the Civil Service', color: 'var(--gold-500)', desc: 'Service-wide oversight & approvals' },
  { key: 'permanent_secretary', label: 'Permanent Secretary', color: 'var(--purple)', desc: 'Approves postings, leave, promotions' },
  { key: 'director', label: 'Director', color: 'var(--blue)', desc: 'Approves departmental requests' },
  { key: 'hr_officer', label: 'DAR Officer', color: 'var(--teal)', desc: 'Maintains nominal roll & records' },
  { key: 'staff', label: 'Staff', color: 'var(--muted)', desc: 'Self-service: profile, leave, training' },
];

@Component({
  selector: 'app-users',
  imports: [FormsModule, IconComponent, AvatarComponent, PageHeaderComponent, PaginatorComponent, EmptyComponent, ModalComponent, EmployeePickerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './users.component.html',
  styles: [`
    .roles { display: grid; grid-template-columns: repeat(6, 1fr); gap: 12px; margin-bottom: 20px; }
    .role { padding: 14px; cursor: pointer; text-align: left; font: inherit; color: var(--text); border-left: 4px solid var(--c); }
    .role.on { box-shadow: 0 0 0 2px var(--c); }
    .role b { display: block; font-size: 13px; } .role small { color: var(--muted); font-size: 11.5px; line-height: 1.35; display: block; margin-top: 4px; }
    .role .n { font-size: 22px; font-weight: 800; color: var(--c); }
    .rpick { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .rpick button { text-align: left; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--border); background: var(--surface); cursor: pointer; font: inherit; color: var(--text); transition: all .2s; }
    .rpick button.on { border-color: var(--c); box-shadow: 0 0 0 3px color-mix(in srgb, var(--c) 20%, transparent); }
    .rpick b { font-size: 13px; display: block; } .rpick small { font-size: 11.5px; color: var(--muted); }
    .dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; margin-right: 6px; }
    @media (max-width: 1200px) { .roles { grid-template-columns: repeat(3, 1fr); } }
  `],
})
export class UsersComponent implements OnInit {
  private api = inject(Api);
  private lookupService = inject(LookupService);
  private toast = inject(ToastService);
  readonly auth = inject(Auth);
  readonly roles = ROLES;
  readonly page = signal<Paginated<User> | null>(null);
  readonly counts = signal<Record<string, number>>({});
  readonly l = signal<Lookups | null>(null);
  readonly editing = signal<User | Partial<User> | null>(null);
  readonly errors = signal<Record<string, string>>({});
  readonly timeAgo = timeAgo;
  f: Query = { role: '', search: '', page: 1 };
  form: Record<string, any> = {};
  officer: PickedEmployee | null = null;
  private timer?: ReturnType<typeof setTimeout>;

  async ngOnInit(): Promise<void> {
    this.load();
    this.loadCounts();
    this.l.set(await this.lookupService.load());
  }
  async load(page?: number): Promise<void> {
    if (page) this.f['page'] = page;
    this.page.set(await this.api.get<Paginated<User>>('users', { ...this.f, per_page: 15 }));
  }
  async loadCounts(): Promise<void> {
    const all = (await this.api.get<{ data: User[] }>('users', { all: 1 })).data;
    this.counts.set(all.reduce((m, u) => ({ ...m, [u.role]: (m[u.role] ?? 0) + 1 }), {} as Record<string, number>));
  }
  searchChanged(): void { clearTimeout(this.timer); this.timer = setTimeout(() => this.load(1), 300); }
  role(k: string) { return ROLES.find((r) => r.key === k); }

  open(u?: User): void {
    this.form = u ? { name: u.name, email: u.email, role: u.role, ministry_id: u.ministry_id, is_active: u.is_active, password: '' } : { role: 'staff', is_active: true, password: '' };
    this.officer = u?.employee ? { id: u.employee.id, name: `${u.employee.first_name} ${u.employee.last_name}`, file_no: u.employee.file_no, gender: u.employee.gender, photo_url: u.employee.photo_url } : null;
    this.errors.set({});
    this.editing.set(u ?? {});
  }

  async save(): Promise<void> {
    const u = this.editing() as User;
    const body: Record<string, any> = { ...this.form, employee_id: this.officer?.id ?? null };
    if (u.id && !body['password']) delete body['password'];
    try {
      if (u.id) await this.api.put(`users/${u.id}`, body); else await this.api.post('users', body);
      this.toast.success(u.id ? 'User updated' : 'User account created');
      this.editing.set(null);
      this.load(); this.loadCounts();
    } catch (e) {
      this.errors.set(fieldErrors(e));
      this.toast.error('Could not save', errorMessage(e));
    }
  }

  async toggle(u: User): Promise<void> {
    try {
      await this.api.put(`users/${u.id}`, { name: u.name, email: u.email, role: u.role, ministry_id: u.ministry_id, employee_id: u.employee_id, is_active: !u.is_active });
      this.toast.info(u.is_active ? 'Account deactivated' : 'Account activated', u.email);
      this.load();
    } catch (e) { this.toast.error('Failed', errorMessage(e)); }
  }
}
