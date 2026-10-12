import { Routes } from '@angular/router';
import { FormAccessGuard } from '@/shared/guards/form-access.guard';

export const ACTIONABLE_ROUTES: Routes = [
    {
        path: 'assigned-ticket',
        data: { breadcrumb: 'Assigned Ticket' },
        loadComponent: () => import('./assigned-ticket/assigned-ticket.component').then((m) => m.AssignedTicketComponent)
    }
];
