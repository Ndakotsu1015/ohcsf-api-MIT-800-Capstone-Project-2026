import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api, errorMessage, fieldErrors } from '../../core/api.service';
import { Employee, Lookups, Qualification, Ref } from '../../core/models';
import { LookupService } from '../../core/lookup.service';
import { ToastService } from '../../core/toast.service';
import { AvatarComponent, IconComponent, PageHeaderComponent } from '../../shared';

/** Form model: every Employee field, loosely typed for two-way binding. */
type StaffForm = { [K in keyof Employee]?: any };

const BANKS = ['Access Bank', 'Citibank', 'Ecobank', 'Fidelity Bank', 'First Bank of Nigeria', 'FCMB', 'Globus Bank', 'GTBank', 'Heritage Bank', 'Jaiz Bank', 'Keystone Bank', 'Polaris Bank', 'Providus Bank', 'Stanbic IBTC', 'Standard Chartered', 'Sterling Bank', 'SunTrust Bank', 'Titan Trust Bank', 'Union Bank', 'UBA', 'Unity Bank', 'Wema Bank', 'Zenith Bank'];
const QUALS = ['First School Leaving Certificate', 'SSCE / WAEC', 'OND', 'NCE', 'HND', 'B.Sc', 'B.A', 'B.Eng', 'LL.B', 'MBBS', 'PGD', 'M.Sc', 'MBA', 'MPA', 'LL.M', 'Ph.D'];

@Component({
  selector: 'app-staff-form',
  imports: [FormsModule, RouterLink, IconComponent, AvatarComponent, PageHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './staff-form.component.html',
  styleUrl: './staff-form.component.scss',
})
export class StaffFormComponent implements OnInit {
  readonly id = input<string>();
  private api = inject(Api);
  private lookupSvc = inject(LookupService);
  private router = inject(Router);
  private toast = inject(ToastService);

  readonly steps = [
    { label: 'Personal', icon: 'user', hint: 'Bio-data' },
    { label: 'Origin & contact', icon: 'map', hint: 'State, LGA, phone' },
    { label: 'Employment', icon: 'briefcase', hint: 'MDA, cadre, GL' },
    { label: 'Qualifications', icon: 'graduation', hint: 'Education & NOK' },
  ];
  readonly banks = BANKS;
  readonly quals = QUALS;
  readonly step = signal(0);
  readonly l = signal<Lookups | null>(null);
  readonly lgas = signal<Ref[]>([]);
  readonly departments = signal<Ref[]>([]);
  readonly units = signal<Ref[]>([]);
  readonly saving = signal(false);
  readonly errors = signal<Record<string, string>>({});
  readonly loaded = signal(false);

  m: StaffForm = {
    title: 'Mr', gender: 'Male', marital_status: 'Married', religion: 'Christianity', employment_status: 'Active', step: 1, qualifications: [],
  };

  readonly designations = computed(() => {
    const l = this.l(); if (!l) return [];
    return l.designations.filter((d) => d.cadre_id == this.cadre() && (!this.gl() || d.grade_level == this.gl()));
  });
  readonly cadre = signal<number | null>(null);
  readonly gl = signal<number | null>(null);
  readonly preview = signal(1);

  async ngOnInit(): Promise<void> {
    this.l.set(await this.lookupSvc.load());
    if (this.id()) {
      const e = (await this.api.get<{ data: Employee }>(`employees/${this.id()}`)).data;
      this.m = { ...e, qualifications: e.qualifications ?? [] };
      for (const k of ['date_of_birth', 'date_of_first_appointment', 'date_of_present_appointment', 'date_of_confirmation']) {
        const key = k as keyof Employee;
        if (this.m[key]) this.m[key] = String(this.m[key]).slice(0, 10);
      }
      this.preview.set(e.id);
      await Promise.all([this.stateChanged(false), this.ministryChanged(false), this.departmentChanged(false)]);
      this.syncCadre();
    }
    this.loaded.set(true);
  }

  async stateChanged(reset = true): Promise<void> {
    if (reset) this.m['lga_id'] = null;
    this.lgas.set(await this.lookupSvc.lgas(this.m['state_id']));
  }
  async ministryChanged(reset = true): Promise<void> {
    if (reset) { this.m['department_id'] = null; this.m['unit_id'] = null; this.units.set([]); }
    this.departments.set(await this.lookupSvc.departments(this.m['ministry_id']));
  }
  async departmentChanged(reset = true): Promise<void> {
    if (reset) this.m['unit_id'] = null;
    this.units.set(await this.lookupSvc.units(this.m['department_id']));
  }
  syncCadre(): void {
    this.cadre.set(this.m['cadre_id'] ? Number(this.m['cadre_id']) : null);
    const gl = this.l()?.grade_levels.find((g) => g.id == this.m['grade_level_id']);
    this.gl.set(gl?.level ?? null);
  }

  addQual(): void { (this.m.qualifications as Qualification[]).push({ qualification: 'B.Sc', institution: '', year: new Date().getFullYear() }); }
  removeQual(i: number): void { (this.m.qualifications as Qualification[]).splice(i, 1); }

  /** Field keys belonging to each wizard step (for error navigation). */
  private stepFields = [
    ['title', 'first_name', 'middle_name', 'last_name', 'gender', 'date_of_birth', 'marital_status', 'religion', 'nin', 'bvn'],
    ['state_id', 'lga_id', 'phone', 'email', 'residential_address', 'permanent_address'],
    ['file_no', 'ippis_no', 'ministry_id', 'department_id', 'unit_id', 'cadre_id', 'grade_level_id', 'designation_id', 'step', 'date_of_first_appointment', 'date_of_present_appointment', 'date_of_confirmation', 'employment_status', 'bank_name'],
    ['highest_qualification', 'qualifications', 'next_of_kin_name', 'next_of_kin_relationship', 'next_of_kin_phone'],
  ];

  err(k: string): string | undefined { return this.errors()[k]; }

  next(): void { if (this.step() < 3) this.step.update((s) => s + 1); }
  prev(): void { if (this.step() > 0) this.step.update((s) => s - 1); }

  async save(): Promise<void> {
    this.saving.set(true);
    this.errors.set({});
    try {
      const body: Record<string, any> = { ...this.m };
      for (const k of ['ministry', 'department', 'unit', 'cadre', 'designation', 'grade_level', 'state', 'lga', 'deployments', 'redeployment_requests', 'reporting_logs', 'biometric', 'enroller', 'leave_requests', 'trainings', 'promotions', 'appraisals']) delete body[k];
      const res = this.id()
        ? await this.api.put<{ data: Employee }>(`employees/${this.id()}`, body)
        : await this.api.post<{ data: Employee }>('employees', body);
      if (this.id()) {
        this.toast.success('Officer record updated', `${res.data.full_name} · ${res.data.file_no}`);
        this.router.navigate(['/staff', res.data.id]);
      } else {
        // New enrollment continues straight to biometric capture.
        this.toast.success('Officer enrolled', `${res.data.full_name} · next, capture biometrics.`);
        this.router.navigate(['/biometrics'], { queryParams: { employee: res.data.id } });
      }
    } catch (e) {
      const fe = fieldErrors(e);
      this.errors.set(fe);
      const first = this.stepFields.findIndex((f) => f.some((k) => fe[k] || Object.keys(fe).some((x) => x.startsWith(k + '.'))));
      if (first >= 0) this.step.set(first);
      this.toast.error('Please review the form', errorMessage(e));
    } finally {
      this.saving.set(false);
    }
  }
}
