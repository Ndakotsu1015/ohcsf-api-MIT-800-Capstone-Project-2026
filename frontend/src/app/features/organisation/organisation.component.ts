import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api } from '../../core/api.service';
import { Ministry, Paginated, Ref } from '../../core/models';
import { EmptyComponent, IconComponent, ModalComponent, PageHeaderComponent, PaginatorComponent } from '../../shared';

interface Dept extends Ref { code: string | null; is_technical: boolean; units_count: number; employees_count: number }
interface Agency extends Ref { ministry?: Ref }

const SECTOR_ICON: Record<string, string> = {
  Governance: 'landmark', Economy: 'wallet', Finance: 'wallet', Security: 'shield', Social: 'heart', Infrastructure: 'building',
  Health: 'heart', Education: 'graduation', Justice: 'shield', Agriculture: 'sparkles', Energy: 'activity', Technology: 'globe', Environment: 'globe',
};

@Component({
  selector: 'app-organisation',
  imports: [FormsModule, RouterLink, IconComponent, PageHeaderComponent, EmptyComponent, ModalComponent, PaginatorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './organisation.component.html',
  styleUrl: './organisation.component.scss',
})
export class OrganisationComponent implements OnInit {
  private api = inject(Api);
  readonly tab = signal<'ministries' | 'agencies'>('ministries');
  readonly ministries = signal<Ministry[]>([]);
  readonly agencies = signal<Paginated<Agency> | null>(null);
  readonly open = signal<Ministry | null>(null);
  readonly depts = signal<Dept[]>([]);
  readonly mAgencies = signal<Agency[]>([]);
  readonly q = signal('');
  readonly sector = signal('');
  aq = '';
  private timer?: ReturnType<typeof setTimeout>;

  readonly sectors = computed(() => [...new Set(this.ministries().map((m) => m.sector).filter(Boolean))].sort() as string[]);
  readonly filtered = computed(() => {
    const q = this.q().toLowerCase();
    return this.ministries().filter((m) => (!this.sector() || m.sector === this.sector()) && (!q || m.name.toLowerCase().includes(q) || (m.acronym ?? '').toLowerCase().includes(q)));
  });
  readonly totals = computed(() => this.ministries().reduce((t, m) => ({ staff: t.staff + (m.employees_count ?? 0), agencies: t.agencies + (m.agencies_count ?? 0), depts: t.depts + (m.departments_count ?? 0) }), { staff: 0, agencies: 0, depts: 0 }));
  readonly maxStaff = computed(() => Math.max(1, ...this.ministries().map((m) => m.employees_count ?? 0)));

  async ngOnInit(): Promise<void> {
    this.ministries.set((await this.api.get<{ data: Ministry[] }>('ministries', { all: 1 })).data);
  }

  icon(s: string | null): string {
    const k = Object.keys(SECTOR_ICON).find((x) => (s ?? '').includes(x));
    return k ? SECTOR_ICON[k] : 'landmark';
  }

  async show(m: Ministry): Promise<void> {
    this.open.set(m);
    this.depts.set([]); this.mAgencies.set([]);
    const [d, a] = await Promise.all([
      this.api.get<{ data: Dept[] }>('departments', { ministry_id: m.id, all: 1 }),
      this.api.get<{ data: Agency[] }>('agencies', { ministry_id: m.id, all: 1 }),
    ]);
    this.depts.set(d.data); this.mAgencies.set(a.data);
  }

  async loadAgencies(page = 1): Promise<void> {
    this.tab.set('agencies');
    this.agencies.set(await this.api.get<Paginated<Agency>>('agencies', { search: this.aq, page, per_page: 20 }));
  }
  agencySearch(): void { clearTimeout(this.timer); this.timer = setTimeout(() => this.loadAgencies(1), 300); }
}
