import { Routes } from '@angular/router';
import { FormAccessGuard } from '@/shared/guards/form-access.guard';

export const TICKET_ROUTES: Routes = [

    {
        path: 'support-ticket',
        data: { breadcrumb: 'Support Ticket' },
        loadComponent: () => import('./support-ticket/support-ticket.component').then((m) => m.SupportTicketComponent)
    },
    {
        path: 'support-ticket/dashboard',
        data: { breadcrumb: 'Support Ticket Dashboard' },
        loadComponent: () => import('./support-ticket/support-ticket-dashboard.component').then((m) => m.SupportTicketDashboardComponent)
    },
    {
        path: 'support-ticket/support-ticket-form',
        data: { breadcrumb: 'Support Ticket Form' },
        loadComponent: () => import('./support-ticket/support-ticket-form/support-ticket-form.component').then((m) => m.SupportTicketFormComponent)
    },
    {
        path: 'my-ticket',
        data: { breadcrumb: 'My Tickets' },
        loadComponent: () => import('./my-ticket/my-ticket.component').then((m) => m.MyTicketComponent)
    }

];
