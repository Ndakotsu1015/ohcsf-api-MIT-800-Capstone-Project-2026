import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Api, errorMessage, fieldErrors } from '../../core/api.service';
import { Auth } from '../../core/auth.service';
import { SettingsService } from '../../core/settings.service';
import { ThemeService } from '../../core/theme.service';
import { ToastService } from '../../core/toast.service';
import { AvatarComponent, IconComponent, PageHeaderComponent } from '../../shared';

@Component({
  selector: 'app-settings',
  imports: [FormsModule, IconComponent, AvatarComponent, PageHeaderComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page" style="max-width:1000px">
      <app-page-header title="Settings" icon="settings" subtitle="Your account, preferences and system configuration" />
      <div class="grid g2">
        <div class="card pad reveal">
          <div class="who">
            @if (auth.user()?.employee; as e) { <app-avatar [seed]="e.id" [gender]="e.gender" [photo]="e.photo_url" [size]="72" /> }
            @else { <app-avatar [seed]="auth.user()?.id ?? 1" [size]="72" /> }
            <div><h3>{{ auth.user()?.name }}</h3><p class="muted small">{{ auth.user()?.email }}</p><span class="badge" style="--c: var(--green-600); margin-top:6px">{{ auth.user()?.role_label }}</span></div>
          </div>
          <h4 class="h">Appearance</h4>
          <div class="themes">
            <button [class.on]="theme.theme() === 'light'" (click)="theme.theme() !== 'light' && theme.toggle()"><span class="sw light"></span>Light</button>
            <button [class.on]="theme.theme() === 'dark'" (click)="theme.theme() !== 'dark' && theme.toggle()"><span class="sw dark"></span>Dark</button>
          </div>
        </div>
        <form class="card pad reveal" style="--i:1" (ngSubmit)="change()">
          <h3 class="row" style="gap:8px"><app-icon name="key" [size]="18" /> Change password</h3>
          <div class="stack" style="margin-top:16px">
            <label class="field"><span>Current password</span><input type="password" class="input" name="c" [(ngModel)]="current" autocomplete="current-password" [class.invalid]="errors()['current_password']" />@if (errors()['current_password']) {<small class="err">{{ errors()['current_password'] }}</small>}</label>
            <label class="field"><span>New password</span><input type="password" class="input" name="n" [ngModel]="pw()" (ngModelChange)="pw.set($event)" autocomplete="new-password" [class.invalid]="errors()['password']" />@if (errors()['password']) {<small class="err">{{ errors()['password'] }}</small>}</label>
            <div class="strength"><i [style.width.%]="strength() * 25" [style.background]="['var(--red)', 'var(--red)', 'var(--orange)', 'var(--gold-500)', 'var(--green-600)'][strength()]"></i></div>
            <span class="tiny muted">{{ ['Too short', 'Weak', 'Fair', 'Good', 'Strong'][strength()] }} · at least 8 characters, mix letters, numbers & symbols</span>
            <label class="field"><span>Confirm new password</span><input type="password" class="input" name="cf" [(ngModel)]="confirm" autocomplete="new-password" /></label>
            <button class="btn primary" type="submit" [disabled]="busy() || !current || pw().length < 8 || pw() !== confirm">@if (busy()) {<span class="spin"></span>} Update password</button>
          </div>
        </form>
      </div>

      @if (isAdmin()) {
        <form class="card pad reveal sys" style="--i:2" (ngSubmit)="saveSystem()">
          <div class="row"><h3 class="row" style="gap:8px;margin:0"><app-icon name="settings" [size]="18" /> System settings</h3><span class="spacer"></span><span class="tiny muted">Used on deployment letters, ID cards and workflows</span></div>
          <div class="form-grid" style="margin-top:16px">
            <label class="field span-all"><span>Organisation</span><input class="input" name="org" [(ngModel)]="sys['org_name']" /></label>
            <label class="field span-all"><span>System name</span><input class="input" name="sn" [(ngModel)]="sys['system_name']" /></label>
            <label class="field"><span>Letter signatory</span><input class="input" name="sig" [(ngModel)]="sys['signatory_name']" /></label>
            <label class="field"><span>Signatory title</span><input class="input" name="sigt" [(ngModel)]="sys['signatory_title']" /></label>
            <label class="field span-all"><span>Office address (letterhead)</span><input class="input" name="addr" [(ngModel)]="sys['office_address']" /></label>
            <label class="field"><span>Reporting window (days after effective date)</span><input type="number" min="1" max="90" class="input" name="rw" [(ngModel)]="sys['reporting_window_days']" /></label>
            <div class="field"><span>Workflow rules</span>
              <label class="switch"><input type="checkbox" name="rb" [ngModel]="sys['require_biometric_for_reporting'] === '1'" (ngModelChange)="sys['require_biometric_for_reporting'] = $event ? '1' : '0'" /><i></i> Require fingerprint match to log reporting</label>
              <label class="switch"><input type="checkbox" name="asr" [ngModel]="sys['allow_staff_requests'] === '1'" (ngModelChange)="sys['allow_staff_requests'] = $event ? '1' : '0'" /><i></i> Allow staff to submit re-deployment requests</label>
            </div>
          </div>
          <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn primary" type="submit" [disabled]="savingSys()">@if (savingSys()) {<span class="spin"></span>} Save system settings</button></div>
        </form>
      }
    </div>
  `,
  styles: [`
    .g2 { grid-template-columns: 1fr 1fr; align-items: start; }
    .who { display: flex; gap: 16px; align-items: center; }
    .h { font-size: 12px; text-transform: uppercase; letter-spacing: .08em; color: var(--muted); margin: 24px 0 10px; }
    .themes { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .themes button { display: flex; flex-direction: column; gap: 8px; align-items: center; padding: 12px; border-radius: 14px; border: 2px solid var(--border); background: var(--surface); cursor: pointer; font-family: inherit; font-weight: 600; font-size: 13px; color: var(--text); }
    .themes button.on { border-color: var(--green-600); }
    .sw { width: 100%; height: 54px; border-radius: 10px; }
    .sw.light { background: linear-gradient(90deg, #00402c 0 25%, #f3f6f4 25%); }
    .sw.dark { background: linear-gradient(90deg, #00402c 0 25%, #0b1612 25%); }
    .strength { height: 6px; border-radius: 99px; background: var(--surface-2); overflow: hidden; }
    .strength i { display: block; height: 100%; transition: width .3s var(--ease), background .3s; }
    .sys { margin-top: 18px; }
    .switch { display: flex; align-items: center; gap: 10px; font-size: 13px; font-weight: 500; color: var(--text); cursor: pointer; margin-top: 8px; }
    .switch input { display: none; }
    .switch i { width: 40px; height: 22px; border-radius: 99px; background: var(--border-strong); position: relative; transition: background .25s; flex: none; }
    .switch i::after { content: ''; position: absolute; left: 3px; top: 3px; width: 16px; height: 16px; border-radius: 50%; background: #fff; box-shadow: var(--shadow-sm); transition: transform .3s var(--ease-spring); }
    .switch input:checked + i { background: var(--green-600); }
    .switch input:checked + i::after { transform: translateX(18px); }
    @media (max-width: 800px) { .g2 { grid-template-columns: 1fr; } }
  `],
})
export class SettingsComponent {
  readonly auth = inject(Auth);
  readonly theme = inject(ThemeService);
  private api = inject(Api);
  private toast = inject(ToastService);
  readonly busy = signal(false);
  readonly errors = signal<Record<string, string>>({});
  readonly pw = signal('');
  private settings = inject(SettingsService);
  readonly isAdmin = computed(() => this.auth.user()?.role === 'super_admin');
  readonly savingSys = signal(false);
  sys: Record<string, string> = {};
  current = '';
  confirm = '';

  constructor() {
    if (this.isAdmin()) this.settings.load(true).then((v) => (this.sys = { ...v }));
  }

  async saveSystem(): Promise<void> {
    this.savingSys.set(true);
    try {
      const r = await this.api.put<{ data: Record<string, string> }>('settings', {
        ...this.sys, reporting_window_days: Number(this.sys['reporting_window_days']),
        require_biometric_for_reporting: this.sys['require_biometric_for_reporting'] === '1', allow_staff_requests: this.sys['allow_staff_requests'] === '1',
      });
      this.sys = { ...r.data };
      this.settings.values.set(r.data);
      this.toast.success('System settings saved');
    } catch (e) { this.toast.error('Could not save settings', errorMessage(e)); }
    finally { this.savingSys.set(false); }
  }
  readonly strength = computed(() => {
    const p = this.pw();
    if (p.length < 8) return 0;
    return 1 + [/[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(p)).length;
  });

  async change(): Promise<void> {
    this.busy.set(true);
    this.errors.set({});
    try {
      await this.api.post('auth/change-password', { current_password: this.current, password: this.pw(), password_confirmation: this.confirm });
      this.toast.success('Password updated');
      this.current = ''; this.confirm = ''; this.pw.set('');
    } catch (e) {
      this.errors.set(fieldErrors(e));
      this.toast.error('Could not update password', errorMessage(e));
    } finally { this.busy.set(false); }
  }
}
