import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, Query } from '../../core/api.service';
import { date, timeAgo } from '../../core/format';
import { Paginated } from '../../core/models';
import { EmptyComponent, IconComponent, PageHeaderComponent, PaginatorComponent } from '../../shared';

interface Log { id: number; action: string; subject_type: string | null; subject_id: number | null; description: string; ip_address: string | null; created_at: string; user?: { name: string; role: string } }

@Component({
  selector: 'app-audit',
  imports: [FormsModule, IconComponent, PageHeaderComponent, PaginatorComponent, EmptyComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <app-page-header title="Audit Trail" icon="activity" subtitle="Every create, update, delete and approval is recorded" />
      <div class="card">
        <div class="toolbar">
          <div class="row wrap" style="gap:6px">@for (a of actions; track a) {<button class="chip" [class.active]="f['action'] === a" (click)="f['action'] = a; load(1)">{{ a || 'All actions' }}</button>}</div>
          <span class="spacer"></span>
          <div class="search input-icon"><app-icon name="search" [size]="16" /><input class="input" placeholder="Search description" [(ngModel)]="f['search']" (ngModelChange)="searchChanged()" /></div>
        </div>
        @if (page()?.data?.length) {
          <div class="feed">
            @for (l of page()!.data; track l.id; let i = $index) {
              <div class="entry" [style.--i]="i">
                <span class="ico" [attr.data-a]="l.action"><app-icon [name]="icon(l.action)" [size]="15" /></span>
                <div class="main"><div>{{ l.description }}</div>
                  <div class="tiny muted">{{ l.user?.name ?? 'System' }} · {{ type(l.subject_type) }}@if (l.subject_id) { #{{ l.subject_id }} }@if (l.ip_address) { · {{ l.ip_address }} }</div></div>
                <div class="when"><b>{{ timeAgo(l.created_at) }}</b><span>{{ date(l.created_at, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) }}</span></div>
              </div>
            }
          </div>
          <app-paginator [page]="page()" (go)="load($event)" />
        } @else { <app-empty icon="activity" title="No activity recorded" /> }
      </div>
    </div>
  `,
  styles: [`
    .feed { padding: 8px 20px; }
    .entry { display: flex; gap: 14px; align-items: center; padding: 12px 0; border-bottom: 1px solid var(--border); animation: rowIn .4s var(--ease) both; animation-delay: calc(var(--i) * 25ms); }
    .entry:last-child { border: 0; }
    .ico { width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center; flex: none; background: var(--surface-2); color: var(--muted); }
    .ico[data-a='created'] { background: var(--green-50); color: var(--green-600); }
    .ico[data-a='updated'] { background: color-mix(in srgb, var(--blue) 12%, transparent); color: var(--blue); }
    .ico[data-a='deleted'], .ico[data-a='rejected'] { background: color-mix(in srgb, var(--red) 12%, transparent); color: var(--red); }
    .ico[data-a='approved'] { background: var(--green-600); color: #fff; }
    .main { flex: 1; min-width: 0; font-size: 13.5px; }
    .when { text-align: right; display: flex; flex-direction: column; font-size: 12px; } .when span { color: var(--muted); font-size: 11.5px; }
  `],
})
export class AuditComponent implements OnInit {
  private api = inject(Api);
  readonly page = signal<Paginated<Log> | null>(null);
  readonly actions = ['', 'created', 'updated', 'deleted', 'approved', 'rejected'];
  readonly date = date;
  readonly timeAgo = timeAgo;
  f: Query = { action: '', search: '', page: 1 };
  private timer?: ReturnType<typeof setTimeout>;

  ngOnInit(): void { this.load(); }
  async load(page?: number): Promise<void> {
    if (page) this.f['page'] = page;
    this.page.set(await this.api.get<Paginated<Log>>('activity-logs', { ...this.f, per_page: 25 }));
  }
  searchChanged(): void { clearTimeout(this.timer); this.timer = setTimeout(() => this.load(1), 300); }
  icon(a: string): string { return ({ created: 'plus', updated: 'edit', deleted: 'trash', approved: 'check', rejected: 'x', login: 'key' } as Record<string, string>)[a] ?? 'activity'; }
  type(t: string | null): string { return t ? t.split('\\').pop()!.replace(/([a-z])([A-Z])/g, '$1 $2') : 'System'; }
}
