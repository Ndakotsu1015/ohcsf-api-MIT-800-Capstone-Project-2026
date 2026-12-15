import { RouterLink } from '@angular/router';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { errorMessage } from '../../core/api.service';
import { Auth } from '../../core/auth.service';
import { ToastService } from '../../core/toast.service';
import { AvatarComponent, IconComponent } from '../../shared';

const DEMO = [
  { role: 'Super Admin', email: 'admin@ohcsf.gov.ng', icon: 'shield' },
  { role: 'Head of Service', email: 'hos@ohcsf.gov.ng', icon: 'landmark' },
  { role: 'Perm. Secretary', email: 'ps@ohcsf.gov.ng', icon: 'briefcase' },
  { role: 'Director', email: 'director@ohcsf.gov.ng', icon: 'award' },
  { role: 'DAR Officer', email: 'hr@ohcsf.gov.ng', icon: 'users' },
  { role: 'Staff', email: 'staff@ohcsf.gov.ng', icon: 'user' },
];

@Component({
  selector: 'app-login',
  imports: [RouterLink, FormsModule, IconComponent, AvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  private auth = inject(Auth);
  private router = inject(Router);
  private toast = inject(ToastService);
  readonly demo = DEMO;
  readonly expired = !!inject(ActivatedRoute).snapshot.queryParamMap.get('expired');

  email = '';
  password = '';
  readonly show = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');

  /** Floating portrait cards on the hero panel. */
  readonly faces = [
    { seed: 11, g: 'Female', name: 'Mrs A. Okonkwo', role: 'Director, DAR', x: 8, y: 16, d: 0 },
    { seed: 42, g: 'Male', name: 'Alh. M. Abubakar', role: 'Perm. Secretary', x: 58, y: 8, d: 1.2 },
    { seed: 77, g: 'Female', name: 'Dr T. Adeyemi', role: 'Chief Medical Officer', x: 62, y: 58, d: .6 },
    { seed: 23, g: 'Male', name: 'Engr E. Effiong', role: 'Asst. Director, ICT', x: 6, y: 64, d: 1.8 },
  ];

  fill(email: string): void {
    this.email = email;
    this.password = 'password';
    this.error.set('');
  }

  async submit(): Promise<void> {
    if (!this.email || !this.password) { this.error.set('Enter your official email and password.'); return; }
    this.busy.set(true);
    this.error.set('');
    try {
      await this.auth.login(this.email, this.password);
      this.toast.success(`Welcome back, ${this.auth.firstName()}`, 'You are signed in to OHCSF DEMS.');
      this.router.navigateByUrl('/dashboard');
    } catch (e) {
      this.error.set(errorMessage(e));
    } finally {
      this.busy.set(false);
    }
  }
}
