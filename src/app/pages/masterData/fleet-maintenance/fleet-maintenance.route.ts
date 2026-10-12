import { Routes } from "@angular/router";
import { FormAccessGuard } from "@/shared/guards/form-access.guard";

export const FLEET_MAINTENANCE_ROUTES: Routes = [
    {
        path: 'mechanic',
        data: { breadcrumb: 'MECHANIC' },
        loadComponent: () => import('./mechanic/mechanic.component').then((m) => m.MechanicComponent)
    },
    {
        path: 'mechanic/mechanic-form',
        data: { breadcrumb: 'Mechanic Form' },
        loadComponent: () => import('./mechanic/mechanic-master-form.component').then((m) => m.MechanicMasterFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'work-item-skill-mapping',
        data: { breadcrumb: 'work item & skills mapping' },
        loadComponent: () => import('./maintenace-work-item/maintenace-work-item.component').then((m) => m.MaintenaceWorkItemComponent)
    },
    {
        path: 'work-item-skill-mapping/work-item-skill-mapping-form',
        data: { breadcrumb: 'form' },
        loadComponent: () => import('./maintenace-work-item/work-item-skill-mapping-form/work-item-skill-mapping-form.component').then((m) => m.WorkItemSkillMappingFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'work-item-skill-mapping/sub-work-item-form',
        data: { breadcrumb: 'Work Items' },
        loadComponent: () => import('./maintenace-work-item/sub-work-item-form/sub-work-item-form.component').then((m) => m.SubWorkItemFormComponent)
    },
    {
        path: 'preventive-schedule',
        data: { breadcrumb: 'Preventive Schedule' },
        loadComponent: () => import('./preventive-schedule/preventive-schedule.component').then((m) => m.PreventiveScheduleComponent)
    },
    {
        path: 'preventive-schedule/preventive-schedule-form',
        data: { breadcrumb: 'Preventive Schedule Form' },
        loadComponent: () => import('./preventive-schedule/preventive-schedule-form.component').then((m) => m.PreventiveScheduleFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'item-work-group',
        data: { breadcrumb: 'Item Work Group' },
        loadComponent: () => import('./item-work-group/item-work-group.component').then((m) => m.ItemWorkGroupComponent)
    },
    {
        path: 'item-work-group/item-work-group-form',
        data: { breadcrumb: 'Item Work Group Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        // canActivate: [FormAccessGuard]
    },
    {
        path: 'item-work-group/sub-item-work-group-form',
        data: { breadcrumb: 'Sub Item Work Group Form' },
        loadComponent: () => import('./item-work-group/sub-item-work-group-form/sub-item-work-group-form.component').then((m) => m.SubItemWorkGroupFormComponent)
    },
    {
        path: 'tyre-item',
        data: { breadcrumb: 'Tyre Item' },
        loadComponent: () => import('./tyre-item/tyre-item.component').then((m) => m.TyreItemComponent)
    },
    {
        path: 'tyre-item/tyre-item-form',
        data: { breadcrumb: 'Tyre Item Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
    },
    {
        path: 'tyre-master',
        data: { breadcrumb: 'Tyre Master' },
        loadComponent: () => import('./tyre-master/tyre-master.component').then((m) => m.TyreMasterComponent)
    },
    {
        path: 'tyre-master/tyre-master-form',
        data: {breadcrumb: 'Tyre Master Form'},
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate : [FormAccessGuard]
    }
];
