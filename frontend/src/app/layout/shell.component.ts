import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { Api } from '../core/api.service';
import { Auth } from '../core/auth.service';
import { ThemeService } from '../core/theme.service';
import { User } from '../core/models';
import { AvatarComponent } from '../shared/avatar.component';
import { IconComponent } from '../shared/icon.component';

type BadgeKey = 'deployments' | 'requests' | 'leave' | 'promotions' | 'tracker' | 'enrollment';
interface NavItem { label: string; icon: string; link: string; roles?: User['role'][]; badge?: BadgeKey; exact?: boolean; query?: Record<string, string> }
interface NavGroup { title: string; items: NavItem[]; collapsible?: boolean }
type Pending = Record<BadgeKey, number>;

const ADMINS: User['role'][] = ['super_admin', 'hocsf', 'permanent_secretary', 'director', 'hr_officer'];
const HR: User['role'][] = ['super_admin', 'hr_officer'];
const DESK: User['role'][] = ['super_admin', 'hr_officer', 'director', 'permanent_secretary', 'hocsf'];

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, AvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
  host: { '(document:keydown)': 'hotkey($event)' },
})
export class ShellComponent implements OnInit {
  readonly auth = inject(Auth);
  readonly theme = inject(ThemeService);
  private api = inject(Api);
  private router = inject(Router);

  readonly collapsed = signal(localStorage.getItem('ohcsf.sidebar') === 'mini');
  readonly mobileOpen = signal(false);
  readonly menuOpen = signal(false);
  readonly bellOpen = signal(false);
  readonly pending = signal<Pending>({ deployments: 0, requests: 0, leave: 0, promotions: 0, tracker: 0, enrollment: 0 });
  readonly pendingTotal = computed(() => { const p = this.pending(); return p.deployments + p.requests + p.leave + p.promotions; });
  readonly today = new Date().toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  readonly closed = signal<Record<string, boolean>>(JSON.parse(localStorage.getItem('ohcsf.nav') ?? '{"DAR Services":true}'));

  private readonly groups: NavGroup[] = [
    { title: 'Overview', items: [
      { label: 'Dashboard', icon: 'dashboard', link: '/dashboard' },
      { label: 'My Profile', icon: 'id-card', link: '/me' },
    ] },
    { title: 'Deployment Management', items: [
      { label: 'Enrollment', icon: 'user-plus', link: '/enrollment', roles: ADMINS, badge: 'enrollment' },
      { label: 'Biometrics', icon: 'fingerprint', link: '/biometrics', roles: ADMINS },
      { label: 'Deployment', icon: 'send', link: '/deployment', roles: ADMINS },
      { label: 'Re-Deployment', icon: 'shuffle', link: '/redeployment' },
      { label: 'Re-Deployment Request', icon: 'inbox', link: '/requests', badge: 'requests' },
      { label: 'Reporting Log', icon: 'qr', link: '/reporting' },
    ] },
    { title: 'Tracker / Status', collapsible: true, items: [
      { label: 'Approval', icon: 'check-circle', link: '/tracker/approved' },
      { label: 'Pending', icon: 'clock', link: '/tracker/pending', badge: 'tracker' },
      { label: 'Rejected', icon: 'x-circle', link: '/tracker/rejected' },
    ] },
    { title: 'Insights', items: [
      { label: 'Reports & Analytics', icon: 'bar-chart', link: '/reports', roles: ADMINS },
      { label: 'MDAs & Structure', icon: 'landmark', link: '/organisation' },
      { label: 'Circulars & Memos', icon: 'megaphone', link: '/circulars' },
    ] },
    { title: 'DAR Services', collapsible: true, items: [
      { label: 'Staff Directory', icon: 'users', link: '/staff', roles: ADMINS },
      { label: 'Leave Management', icon: 'calendar-check', link: '/leave', badge: 'leave' },
      { label: 'Training & Capacity', icon: 'graduation', link: '/trainings' },
      { label: 'Promotions', icon: 'trending', link: '/promotions', roles: ADMINS, badge: 'promotions' },
      { label: 'Performance (APER)', icon: 'star', link: '/appraisals', roles: ADMINS },
      { label: 'Retirement Planner', icon: 'hourglass', link: '/retirements', roles: ADMINS },
    ] },
    { title: 'Administration', items: [
      { label: 'Master Data', icon: 'database', link: '/master-data', roles: HR },
      { label: 'Users & Roles', icon: 'shield', link: '/users', roles: ['super_admin'] },
      { label: 'Audit Trail', icon: 'activity', link: '/audit', roles: ['super_admin'] },
      { label: 'Settings', icon: 'settings', link: '/settings' },
    ] },
  ];

  readonly canScan = computed(() => { const r = this.auth.user()?.role; return !!r && DESK.includes(r); });

  readonly nav = computed(() => {
    const role = this.auth.user()?.role;
    return this.groups
      .map((g) => ({ ...g, items: g.items.filter((i) => !i.roles || (role && i.roles.includes(role))) }))
      .filter((g) => g.items.length);
  });

  ngOnInit(): void {
    this.refreshPending();
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
      this.mobileOpen.set(false);
      this.menuOpen.set(false);
      this.bellOpen.set(false);
    });
  }

  async refreshPending(): Promise<void> {
    if (!this.auth.canManageStaff() && !this.auth.canApprove()) return;
    try {
      const d = await this.api.get<{ pending: Omit<Pending, 'tracker'> }>('dashboard');
      this.pending.set({ ...d.pending, tracker: d.pending.deployments + d.pending.requests, enrollment: this.auth.canApprove() ? d.pending.enrollment : 0 });
    } catch { /* non-critical */ }
  }

  toggleGroup(title: string): void {
    this.closed.update((c) => ({ ...c, [title]: !c[title] }));
    localStorage.setItem('ohcsf.nav', JSON.stringify(this.closed()));
  }

  toggleSidebar(): void {
    this.collapsed.update((v) => !v);
    localStorage.setItem('ohcsf.sidebar', this.collapsed() ? 'mini' : 'full');
  }

  search(q: string): void {
    q = q.trim();
    if (q) this.router.navigate(['/enrollment'], { queryParams: { search: q } });
  }

  hotkey(e: KeyboardEvent): void {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      document.querySelector<HTMLInputElement>('#global-search')?.focus();
    }
  }
}
