import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Api, errorMessage, fieldErrors, Query } from '../../core/api.service';
import { Auth } from '../../core/auth.service';
import { date } from '../../core/format';
import { Circular, Paginated } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { EmptyComponent, IconComponent, ModalComponent, PageHeaderComponent, PaginatorComponent, StatusBadgeComponent } from '../../shared';

@Component({
  selector: 'app-circulars',
  imports: [FormsModule, IconComponent, PageHeaderComponent, PaginatorComponent, StatusBadgeComponent, EmptyComponent, ModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './circulars.component.html',
  styles: [`
    .layout { display: grid; grid-template-columns: 400px 1fr; gap: 20px; align-items: start; }
    .list { display: flex; flex-direction: column; }
    .item { text-align: left; padding: 14px 18px; border: 0; border-bottom: 1px solid var(--border); background: none; cursor: pointer; font: inherit; color: var(--text); display: flex; flex-direction: column; gap: 4px; transition: background .2s; position: relative; animation: rowIn .4s var(--ease) both; animation-delay: calc(var(--i) * 30ms); }
    .item:hover { background: var(--surface-2); }
    .item.on { background: var(--green-50); } .item.on::before { content: ''; position: absolute; left: 0; top: 10px; bottom: 10px; width: 3px; border-radius: 0 3px 3px 0; background: var(--green-600); }
    .item b { font-size: 13.5px; line-height: 1.35; }
    .reader { position: sticky; top: calc(var(--topbar-h) + 20px); overflow: hidden; }
    .letterhead { padding: 24px 30px; text-align: center; border-bottom: 3px double var(--border-strong); background: linear-gradient(180deg, var(--green-50), transparent); }
    .letterhead .flag { width: 48px; height: 32px; margin: 0 auto 10px; display: flex; border-radius: 4px; overflow: hidden; box-shadow: 0 0 0 1px var(--border-strong), var(--shadow-sm); }
    .letterhead .flag i { flex: 1; background: #008751; } .letterhead .flag i:nth-child(2) { background: #fff; }
    .letterhead h5 { font-family: 'Fraunces', serif; font-size: 16px; letter-spacing: .04em; text-transform: uppercase; }
    .letterhead p { font-size: 12px; color: var(--muted); }
    .doc { padding: 26px 34px 34px; animation: fadeUp .4s var(--ease) both; }
    .doc h2 { font-family: 'Fraunces', serif; font-weight: 600; font-size: 22px; line-height: 1.3; margin: 14px 0; }
    .doc .body { white-space: pre-line; line-height: 1.75; font-size: 14px; color: var(--text-2); }
    .sign { margin-top: 28px; font-size: 13px; } .sign b { display: block; font-family: 'Fraunces', serif; font-size: 15px; }
    @media (max-width: 1100px) { .layout { grid-template-columns: 1fr; } .reader { position: static; } }
    @media print { .layout > .card:first-child { display: none; } }
  `],
})
export class CircularsComponent implements OnInit {
  private api = inject(Api);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  readonly auth = inject(Auth);
  readonly page = signal<Paginated<Circular> | null>(null);
  readonly selected = signal<Circular | null>(null);
  readonly creating = signal(false);
  readonly saving = signal(false);
  readonly errors = signal<Record<string, string>>({});
  readonly date = date;
  f: Query = { category: '', priority: '', search: '', page: 1 };
  form: Record<string, any> = {};
  private timer?: ReturnType<typeof setTimeout>;

  canWrite(): boolean { return this.auth.hasRole('super_admin', 'hocsf', 'permanent_secretary', 'hr_officer'); }

  async ngOnInit(): Promise<void> {
    await this.load();
    const open = Number(this.route.snapshot.queryParamMap.get('open'));
    const found = this.page()?.data.find((c) => c.id === open);
    if (found) this.selected.set(found);
    else if (open) this.selected.set((await this.api.get<{ data: Circular }>(`circulars/${open}`)).data);
    else this.selected.set(this.page()?.data[0] ?? null);
  }

  async load(page?: number): Promise<void> {
    if (page) this.f['page'] = page;
    this.page.set(await this.api.get<Paginated<Circular>>('circulars', { ...this.f, per_page: 12 }));
  }
  searchChanged(): void { clearTimeout(this.timer); this.timer = setTimeout(() => this.load(1), 300); }

  openCreate(): void {
    const y = new Date().getFullYear();
    this.form = { ref_no: `HCSF/CMO/${y}/${String(Math.floor(Math.random() * 900) + 100)}`, category: 'Circular', priority: 'Normal', published_at: new Date().toISOString().slice(0, 10), title: '', body: '' };
    this.errors.set({});
    this.creating.set(true);
  }

  async save(): Promise<void> {
    this.saving.set(true);
    try {
      const res = await this.api.post<{ data: Circular }>('circulars', this.form);
      this.toast.success('Circular published', res.data.ref_no);
      this.creating.set(false);
      await this.load(1);
      this.selected.set(res.data);
    } catch (e) {
      this.errors.set(fieldErrors(e));
      this.toast.error('Could not publish', errorMessage(e));
    } finally { this.saving.set(false); }
  }

  print(): void { window.print(); }
}
