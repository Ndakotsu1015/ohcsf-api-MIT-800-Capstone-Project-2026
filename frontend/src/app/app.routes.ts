import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/guards';

const MANAGERS = ['super_admin', 'hocsf', 'permanent_secretary', 'director', 'hr_officer'] as const;
const HR = ['super_admin', 'hr_officer'] as const;

export const routes: Routes = [
  // Public QR verification and tracking (no sign-in).
  { path: 'verify/:token', title: 'Verify · OHCSF', loadComponent: () => import('./features/verify/verify.component').then((m) => m.VerifyComponent) },
  { path: 'track', title: 'Track a request · OHCSF', loadComponent: () => import('./features/verify/verify.component').then((m) => m.VerifyComponent) },
  { path: 'login', title: 'Sign in · OHCSF DEMS', canActivate: [guestGuard], loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent) },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell.component').then((m) => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', title: 'Dashboard · OHCSF DEMS', loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent) },
      { path: 'me', title: 'My Profile · OHCSF DEMS', loadComponent: () => import('./features/staff/staff-profile.component').then((m) => m.StaffProfileComponent) },
      { path: 'staff', title: 'Staff Directory · OHCSF DEMS', canActivate: [roleGuard(...MANAGERS)], loadComponent: () => import('./features/staff/staff-list.component').then((m) => m.StaffListComponent) },
      { path: 'staff/new', title: 'Add Officer · OHCSF DEMS', canActivate: [roleGuard(...HR)], loadComponent: () => import('./features/staff/staff-form.component').then((m) => m.StaffFormComponent) },
      { path: 'staff/:id', title: 'Officer Profile · OHCSF DEMS', canActivate: [roleGuard(...MANAGERS)], loadComponent: () => import('./features/staff/staff-profile.component').then((m) => m.StaffProfileComponent) },
      { path: 'staff/:id/edit', title: 'Edit Officer · OHCSF DEMS', canActivate: [roleGuard(...HR)], loadComponent: () => import('./features/staff/staff-form.component').then((m) => m.StaffFormComponent) },
      { path: 'enrollment', title: 'Enrollment · OHCSF DEMS', canActivate: [roleGuard(...MANAGERS)], loadComponent: () => import('./features/enrollment/enrollment.component').then((m) => m.EnrollmentComponent) },
      { path: 'biometrics', title: 'Biometrics · OHCSF DEMS', canActivate: [roleGuard(...MANAGERS)], loadComponent: () => import('./features/biometrics/biometrics.component').then((m) => m.BiometricsComponent) },
      { path: 'deployment', title: 'Deployment · OHCSF DEMS', canActivate: [roleGuard(...MANAGERS)], data: { type: 'Deployment' }, loadComponent: () => import('./features/deployments/deployments.component').then((m) => m.DeploymentsComponent) },
      { path: 'redeployment', title: 'Re-Deployment · OHCSF DEMS', data: { type: 'Re-Deployment' }, loadComponent: () => import('./features/deployments/deployments.component').then((m) => m.DeploymentsComponent) },
      { path: 'requests', title: 'Re-Deployment Requests · OHCSF DEMS', loadComponent: () => import('./features/requests/requests.component').then((m) => m.RequestsComponent) },
      { path: 'reporting', title: 'Reporting Log · OHCSF DEMS', loadComponent: () => import('./features/reporting/reporting.component').then((m) => m.ReportingComponent) },
      { path: 'tracker', pathMatch: 'full', redirectTo: 'tracker/pending' },
      { path: 'tracker/:status', title: 'Tracker · OHCSF DEMS', loadComponent: () => import('./features/tracker/tracker.component').then((m) => m.TrackerComponent) },
      { path: 'reports', title: 'Reports · OHCSF DEMS', canActivate: [roleGuard(...MANAGERS)], loadComponent: () => import('./features/reports/reports.component').then((m) => m.ReportsComponent) },
      { path: 'leave', title: 'Leave · OHCSF DEMS', loadComponent: () => import('./features/leave/leave.component').then((m) => m.LeaveComponent) },
      { path: 'trainings', title: 'Training · OHCSF DEMS', loadComponent: () => import('./features/trainings/trainings.component').then((m) => m.TrainingsComponent) },
      { path: 'trainings/:id', title: 'Training · OHCSF DEMS', loadComponent: () => import('./features/trainings/training-detail.component').then((m) => m.TrainingDetailComponent) },
      { path: 'promotions', title: 'Promotions · OHCSF DEMS', canActivate: [roleGuard(...MANAGERS)], loadComponent: () => import('./features/promotions/promotions.component').then((m) => m.PromotionsComponent) },
      { path: 'appraisals', title: 'APER · OHCSF DEMS', canActivate: [roleGuard(...MANAGERS)], loadComponent: () => import('./features/appraisals/appraisals.component').then((m) => m.AppraisalsComponent) },
      { path: 'retirements', title: 'Retirements · OHCSF DEMS', canActivate: [roleGuard(...MANAGERS)], loadComponent: () => import('./features/retirements/retirements.component').then((m) => m.RetirementsComponent) },
      { path: 'organisation', title: 'MDAs · OHCSF DEMS', loadComponent: () => import('./features/organisation/organisation.component').then((m) => m.OrganisationComponent) },
      { path: 'circulars', title: 'Circulars · OHCSF DEMS', loadComponent: () => import('./features/circulars/circulars.component').then((m) => m.CircularsComponent) },
      { path: 'master-data', title: 'Master Data · OHCSF DEMS', canActivate: [roleGuard(...HR)], loadComponent: () => import('./features/master-data/master-data.component').then((m) => m.MasterDataComponent) },
      { path: 'users', title: 'Users · OHCSF DEMS', canActivate: [roleGuard('super_admin')], loadComponent: () => import('./features/users/users.component').then((m) => m.UsersComponent) },
      { path: 'audit', title: 'Audit Trail · OHCSF DEMS', canActivate: [roleGuard('super_admin')], loadComponent: () => import('./features/audit/audit.component').then((m) => m.AuditComponent) },
      { path: 'settings', title: 'Settings · OHCSF DEMS', loadComponent: () => import('./features/settings/settings.component').then((m) => m.SettingsComponent) },
    ],
  },
  { path: '**', redirectTo: '' },
];
