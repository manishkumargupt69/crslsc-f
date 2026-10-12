import { FormAccessGuard } from '@/shared/guards/form-access.guard';
import { Routes } from '@angular/router';

export const SUPPORT_TICKET_ROUTES: Routes = [
  {
    path: 'support-ticket-setup',
    data: { breadcrumb: 'Support Ticket Setup' },
    loadComponent: () => import('./support-ticket-setup/support-ticket-setup.component').then(m => m.SupportTicketSetupComponent)
  },
  {
    path: 'support-ticket-setup/support-ticket-setup-form',
    data: { breadcrumb: 'Support Ticket Setup Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'application',
    data: { breadcrumb: 'Application Master' },
    loadComponent: () => import('./application/application.component').then((m) => m.ApplicationComponent)
  },
  {
    path: 'application/application-form',
    data: { breadcrumb: 'Application Master Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
  {
    path: 'problem-type',
    data: { breadcrumb: 'Problem Type' },
    loadComponent: () => import('./problem-type/problem-type.component').then((m) => m.ProblemTypeComponent)
  },
  {
    path: 'problem-type/problem-type-form',
    data: { breadcrumb: 'Problem Type Form' },
    loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    canActivate: [FormAccessGuard]
  },
];
