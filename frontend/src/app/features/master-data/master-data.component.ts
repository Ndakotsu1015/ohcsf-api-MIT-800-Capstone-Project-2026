import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, errorMessage, fieldErrors } from '../../core/api.service';
import { naira } from '../../core/format';
import { LookupService } from '../../core/lookup.service';
import { Lookups, Paginated } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { EmptyComponent, IconComponent, ModalComponent, PageHeaderComponent, PaginatorComponent } from '../../shared';

type FieldType = 'text' | 'number' | 'select' | 'checkbox' | 'textarea' | 'color' | 'money';
interface Field { key: string; label: string; type?: FieldType; options?: () => { value: any; label: string }[]; required?: boolean; table?: boolean; span?: boolean }
interface Entity { key: string; label: string; icon: string; endpoint: string; sort?: string; fields: Field[]; filter?: Field }

/** Configuration-driven CRUD for reference tables. */
@Component({
  selector: 'app-master-data',
  imports: [FormsModule, IconComponent, PageHeaderComponent, PaginatorComponent, EmptyComponent, ModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './master-data.component.html',
  styles: [`
    .layout { display: grid; grid-template-columns: 250px 1fr; gap: 20px; align-items: start; }
    .menu { padding: 8px; position: sticky; top: calc(var(--topbar-h) + 20px); }
    .menu button { width: 100%; display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 10px; border: 0; background: none; font-family: inherit; font-weight: 600; font-size: 13.5px; color: var(--text-2); cursor: pointer; transition: all .2s; text-align: left; }
    .menu button:hover { background: var(--surface-2); }
    .menu button.on { background: var(--green-50); color: var(--green-700); }
    .menu button span { margin-left: auto; font-size: 11.5px; color: var(--muted); }
    .swatch { display: inline-block; width: 16px; height: 16px; border-radius: 5px; vertical-align: middle; margin-right: 6px; }
    @media (max-width: 900px) { .layout { grid-template-columns: 1fr; } .menu { position: static; display: flex; overflow-x: auto; } .menu button { white-space: nowrap; } }
  `],
})
export class MasterDataComponent implements OnInit {
  private api = inject(Api);
  private toast = inject(ToastService);
  private lookupSvc = inject(LookupService);
  readonly l = signal<Lookups | null>(null);
  readonly naira = naira;

  private ministries = () => (this.l()?.ministries ?? []).map((m) => ({ value: m.id, label: m.name }));
  private cadres = () => (this.l()?.cadres ?? []).map((m) => ({ value: m.id, label: m.name }));

  readonly entities: Entity[] = [
    { key: 'ministries', label: 'Ministries', icon: 'landmark', endpoint: 'ministries', fields: [
      { key: 'name', label: 'Name', required: true, table: true, span: true }, { key: 'acronym', label: 'Acronym', table: true }, { key: 'sector', label: 'Sector', table: true },
      { key: 'permanent_secretary', label: 'Permanent Secretary', table: true }, { key: 'address', label: 'Address', span: true }, { key: 'website', label: 'Website' } ] },
    { key: 'agencies', label: 'Agencies', icon: 'building', endpoint: 'agencies', filter: { key: 'ministry_id', label: 'Ministry', type: 'select', options: this.ministries }, fields: [
      { key: 'name', label: 'Name', required: true, table: true, span: true }, { key: 'acronym', label: 'Acronym', table: true },
      { key: 'ministry_id', label: 'Supervising ministry', type: 'select', options: this.ministries, required: true, table: true, span: true } ] },
    { key: 'departments', label: 'Departments', icon: 'layers', endpoint: 'departments', filter: { key: 'ministry_id', label: 'Ministry', type: 'select', options: this.ministries }, fields: [
      { key: 'name', label: 'Name', required: true, table: true, span: true }, { key: 'code', label: 'Code', table: true },
      { key: 'ministry_id', label: 'Ministry', type: 'select', options: this.ministries, required: true, table: true }, { key: 'is_technical', label: 'Technical department', type: 'checkbox', table: true } ] },
    { key: 'cadres', label: 'Cadres', icon: 'briefcase', endpoint: 'cadres', fields: [
      { key: 'name', label: 'Name', required: true, table: true }, { key: 'code', label: 'Code', table: true }, { key: 'description', label: 'Description', type: 'textarea', span: true } ] },
    { key: 'grade-levels', label: 'Grade levels', icon: 'trending', endpoint: 'grade-levels', sort: 'level', fields: [
      { key: 'level', label: 'Level', type: 'number', required: true, table: true }, { key: 'name', label: 'Name', required: true, table: true },
      { key: 'category', label: 'Category', type: 'select', options: () => ['Junior', 'Senior', 'Management'].map((v) => ({ value: v, label: v })), table: true },
      { key: 'min_salary', label: 'Min annual salary', type: 'money', table: true }, { key: 'max_salary', label: 'Max annual salary', type: 'money', table: true } ] },
    { key: 'designations', label: 'Designations', icon: 'award', endpoint: 'designations', sort: '-grade_level', filter: { key: 'cadre_id', label: 'Cadre', type: 'select', options: this.cadres }, fields: [
      { key: 'name', label: 'Name', required: true, table: true, span: true }, { key: 'cadre_id', label: 'Cadre', type: 'select', options: this.cadres, table: true }, { key: 'grade_level', label: 'Grade level', type: 'number', required: true, table: true } ] },
    { key: 'leave-types', label: 'Leave types', icon: 'calendar', endpoint: 'leave-types', fields: [
      { key: 'name', label: 'Name', required: true, table: true }, { key: 'days_allowed', label: 'Days allowed', type: 'number', required: true, table: true },
      { key: 'is_paid', label: 'Paid leave', type: 'checkbox', table: true }, { key: 'color', label: 'Colour', type: 'color', table: true }, { key: 'description', label: 'Description', type: 'textarea', span: true } ] },
  ];

  readonly current = signal<Entity>(this.entities[0]);
  readonly page = signal<Paginated<any> | null>(null);
  readonly loading = signal(false);
  readonly editing = signal<any | null>(null);
  readonly deleting = signal<any | null>(null);
  readonly errors = signal<Record<string, string>>({});
  readonly tableFields = computed(() => this.current().fields.filter((f) => f.table));
  search = '';
  filterVal: any = '';
  form: Record<string, any> = {};
  private timer?: ReturnType<typeof setTimeout>;

  async ngOnInit(): Promise<void> {
    this.l.set(await this.lookupSvc.load());
    this.load();
  }

  singular(): string { return this.current().label.replace(/ies$/, 'y').replace(/s$/, '').toLowerCase(); }

  select(e: Entity): void { this.current.set(e); this.search = ''; this.filterVal = ''; this.load(1); }

  async load(page = 1): Promise<void> {
    const e = this.current();
    this.loading.set(true);
    try {
      this.page.set(await this.api.get<Paginated<any>>(e.endpoint, { search: this.search, page, per_page: 15, sort: e.sort, ...(e.filter ? { [e.filter.key]: this.filterVal } : {}) }));
    } finally { this.loading.set(false); }
  }
  searchChanged(): void { clearTimeout(this.timer); this.timer = setTimeout(() => this.load(1), 300); }

  display(row: any, f: Field): string {
    const v = row[f.key];
    if (f.type === 'checkbox') return v ? 'Yes' : 'No';
    if (f.type === 'money') return naira(Number(v));
    if (f.type === 'select') {
      if (f.key === 'ministry_id') return row.ministry?.acronym || row.ministry?.name || '—';
      if (f.key === 'cadre_id') return row.cadre?.name ?? '—';
      return v ?? '—';
    }
    return v ?? '—';
  }

  open(row?: any): void {
    this.form = row ? { ...row } : Object.fromEntries(this.current().fields.map((f) => [f.key, f.type === 'checkbox' ? false : f.type === 'color' ? '#008751' : null]));
    this.errors.set({});
    this.editing.set(row ?? {});
  }

  async save(): Promise<void> {
    const e = this.current(), row = this.editing();
    const body = Object.fromEntries(e.fields.map((f) => [f.key, this.form[f.key]]));
    try {
      if (row?.id) await this.api.put(`${e.endpoint}/${row.id}`, body);
      else await this.api.post(e.endpoint, body);
      this.toast.success(`${this.singular()} saved`);
      this.editing.set(null);
      this.lookupSvc.invalidate();
      this.l.set(await this.lookupSvc.load());
      this.load(this.page()?.current_page ?? 1);
    } catch (err) {
      this.errors.set(fieldErrors(err));
      this.toast.error('Could not save', errorMessage(err));
    }
  }

  async remove(): Promise<void> {
    const e = this.current(), row = this.deleting();
    try {
      await this.api.delete(`${e.endpoint}/${row.id}`);
      this.toast.success('Record deleted');
      this.deleting.set(null);
      this.lookupSvc.invalidate();
      this.load(this.page()?.current_page ?? 1);
    } catch (err) {
      this.toast.error('Cannot delete', 'This record is still referenced by other records.');
      this.deleting.set(null);
    }
  }
}
