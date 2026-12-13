import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal, effect } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../core/api.service';
import { Auth } from '../../core/auth.service';
import { date, timeAgo } from '../../core/format';
import { Deployment, Paginated, RedeploymentRequest, TrackerItem } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { DecisionComponent, EmptyComponent, IconComponent, ModalComponent, PageHeaderComponent, PaginatorComponent, SkeletonRowsComponent, StatusBadgeComponent } from '../../shared';
import { OfficerCellComponent } from '../../shared/officer-cell.component';
import { TimelineComponent } from '../../shared/timeline.component';
import { DeploymentDetailComponent } from '../deployments/deployment-detail.component';

type StatusKey = 'approved' | 'pending' | 'rejected';
const STATUS: Record<StatusKey, { api: string; title: string; icon: string; color: string; sub: string }> = {
  approved: { api: 'Approved', title: 'Approval', icon: 'check-circle', color: 'var(--green-600)', sub: 'Approved deployments, re-deployments and requests' },
  pending: { api: 'Pending', title: 'Pending', icon: 'clock', color: 'var(--gold-500)', sub: 'Items waiting for a decision, oldest first' },
  rejected: { api: 'Rejected', title: 'Rejected', icon: 'x-circle', color: 'var(--red)', sub: 'Declined items and the reasons given' },
};
type Page = Paginated<TrackerItem> & { counts: Record<string, number> };

@Component({
  selector: 'app-tracker',
  imports: [FormsModule, RouterLink, IconComponent, PageHeaderComponent, PaginatorComponent, StatusBadgeComponent, EmptyComponent, SkeletonRowsComponent, ModalComponent, DecisionComponent, OfficerCellComponent, TimelineComponent, DeploymentDetailComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tracker.component.html',
  styleUrl: './tracker.component.scss',
})
export class TrackerComponent implements OnInit {
  private api = inject(Api);
  private toast = inject(ToastService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  readonly auth = inject(Auth);
  /** Route param via withComponentInputBinding. */
  readonly status = input<StatusKey>('pending');
  readonly meta = computed(() => STATUS[this.status()] ?? STATUS.pending);
  readonly statuses = Object.entries(STATUS) as [StatusKey, (typeof STATUS)[StatusKey]][];
  readonly page = signal<Page | null>(null);
  readonly loading = signal(true);
  readonly kind = signal('all');
  readonly openDeployment = signal<number | null>(null);
  readonly request = signal<RedeploymentRequest | null>(null);
  readonly deciding = signal<RedeploymentRequest | null>(null);
  readonly lookupBusy = signal(false);
  readonly date = date;
  readonly timeAgo = timeAgo;
  readonly kinds = [
    { key: 'all', label: 'All', icon: 'layers' }, { key: 'deployment', label: 'Deployment', icon: 'send' },
    { key: 'redeployment', label: 'Re-Deployment', icon: 'shuffle' }, { key: 'request', label: 'Requests', icon: 'inbox' },
  ];
  search = '';
  ref = '';
  private pageNo = 1;
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => { this.status(); this.pageNo = 1; this.load(); });
  }

  ngOnInit(): void {
    const k = this.route.snapshot.queryParamMap.get('kind');
    if (k) this.kind.set(k);
  }

  async load(page = this.pageNo): Promise<void> {
    this.pageNo = page;
    this.loading.set(true);
    try {
      this.page.set(await this.api.get<Page>('tracker', { status: this.meta().api, kind: this.kind(), search: this.search, page, per_page: 12 }));
    } catch (e) { this.toast.error('Could not load tracker', errorMessage(e)); }
    finally { this.loading.set(false); }
  }

  setKind(k: string): void {
    this.kind.set(k);
    this.router.navigate([], { queryParams: { kind: k === 'all' ? null : k }, replaceUrl: true });
    this.load(1);
  }

  searchChanged(): void { clearTimeout(this.timer); this.timer = setTimeout(() => this.load(1), 300); }

  async openItem(it: TrackerItem): Promise<void> {
    if (it.kind === 'request') {
      this.request.set((await this.api.get<{ data: RedeploymentRequest }>(`redeployment-requests/${it.id}`)).data);
    } else {
      this.openDeployment.set(it.id);
    }
  }

  async lookup(): Promise<void> {
    const ref = this.ref.trim().toUpperCase();
    if (!ref) return;
    this.lookupBusy.set(true);
    try {
      const r = await this.api.get<{ data: Deployment | RedeploymentRequest; kind: 'deployment' | 'request' }>('tracker/lookup', { ref });
      if (r.kind === 'deployment') this.openDeployment.set(r.data.id);
      else this.request.set(r.data as RedeploymentRequest);
    } catch (e) { this.toast.error('Not found', errorMessage(e)); }
    finally { this.lookupBusy.set(false); }
  }

  age(it: TrackerItem): { text: string; cls: string } {
    const d = it.age_days;
    return { text: d === 0 ? 'today' : `${d} day${d === 1 ? '' : 's'} in queue`, cls: d > 14 ? 'late' : d > 5 ? 'soon' : 'ok' };
  }

  kindIcon(k: string): string { return k === 'request' ? 'inbox' : k === 'redeployment' ? 'shuffle' : 'send'; }

  decided(): void {
    this.deciding.set(null);
    this.request.set(null);
    this.load();
  }
}
