import { Routes } from "@angular/router";
import { FormAccessGuard } from '@/shared/guards/form-access.guard';

export const CONFIG_ROUTES: Routes = [
    {
        path: 'master-configs',
        data: { breadcrumb: 'Master Configs' },
        loadComponent: () => import('./master-configs/master-configs.component').then((m) => m.MasterConfigsComponent)
    },
    {
        path: 'language',
        data: { breadcrumb: 'Language' },
        loadComponent: () => import('./language/language.component').then((m) => m.LanguageComponent)
    },
    {
        path: 'language/language-form',
        data: { breadcrumb: 'Language Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'financial-year',
        data: { breadcrumb: 'Financial-Year' },
        loadComponent: () => import('./financial-year/financial-year.component').then((m) => m.FinancialYearComponent)
    },
    {
        path: 'financial-year/financial-year-form',
        data: { breadcrumb: 'Financial-Year Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'master-configs/process-level-form',
        data: { breadcrumb: 'Process Parameters Form' },
        loadComponent: () => import('./process-level/process-level-form/process-level-form.component').then((m) => m.ProcessLevelFormComponent)
    },
    {
        path: 'role-based-data-security',
        data: { breadcrumb: 'Role Base Data Security' },
        loadComponent: () => import('./role-based-data-security/role-based-data-security.component').then((m) => m.RoleBasedDataSecurityComponent)
    },
    {
        path: 'role-based-data-security/role-based-data-security-form',
        data: { breadcrumb: 'Role Base Data Security Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'system-level',
        data: { breadcrumb: 'System Parameters' },
        loadComponent: () => import('./system-level/system-level.component').then((m) => m.SystemLevelComponent)
    },
    {
        path: 'system-level/system-level-form',
        data: { breadcrumb: 'System Parameters Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'job',
        data: { breadcrumb: 'Job' },
        loadComponent: () => import('./job/job.component').then((m) => m.JobComponent)
    },
    {
        path: 'job/job-form',
        data: { breadcrumb: 'Job Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'job/job-master-edit',
        data: { breadcrumb: 'Job/Activity Master Form' },
        loadComponent: () => import('./job/job-master-edit/job-master-edit.component').then((m) => m.JobMasterEditComponent)
    },
    {
        path: 'access-management',
        data: { breadcrumb: 'Access-Management' },
        loadComponent: () => import('./acess-management/access-management.component').then((m) => m.AccessManagementComponent)
    },
    {
        path: 'access-management/access-management-form',
        data: { breadcrumb: 'Access-Management Form' },
        loadComponent: () => import('./acess-management/access-management.component').then((m) => m.AccessManagementComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'access-management-table',
        data: { breadcrumb: 'Access-Management-Table' },
        loadComponent: () => import('./acess-management/access-management-table/access-management-table.component').then((m) => m.AccessManagementTableComponent)
    },
    {
        path: 'access-management-table/access-management-table-form',
        data: { breadcrumb: 'Access-Management-Table Form' },
        loadComponent: () => import('./acess-management/access-management.component').then((m) => m.AccessManagementComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'audit-change-log',
        data: { breadcrumb: 'Audit Change Log' },
        loadComponent: () => import('./audit-change-log/audit-change-log.component').then((m) => m.AuditChangeLogComponent)
    },
    {
        path: 'inspection',
        data: { breadcrumb: 'Inspection' },
        loadComponent: () => import('./form-config/form-config.component').then((m) => m.FormConfigComponent)
    },
    {
        path: 'inspection/form',
        data: { breadcrumb: 'Inspection Form' },
        loadComponent: () => import('./form-config/form-config-form.component').then((m) => m.FormConfigFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'form-config/render/:id',
        data: { breadcrumb: 'Form Preview' },
        loadComponent: () => import('./form-config/form-config-render.component').then((m) => m.FormConfigRenderComponent)
    },
    {
        path: 'inspection-response',
        data: { breadcrumb: 'Questionnaire Response' },
        loadComponent: () => import('./questionnaire-form/questionnaire-form.component').then((m) => m.QuestionnaireFormComponent)
    },
    {
        path: 'notification',
        data: { breadcrumb: 'Notification' },
        loadComponent: () => import('./notification/notification.component').then((m) => m.NotificationComponent)
    },
    {
        path: 'stationary',
        data: { breadcrumb: 'Stationary' },
        loadComponent: () => import('./stationary/stationary.component').then((m) => m.StationaryComponent)
    },
    {
        path: 'stationary/stationary-form',
        data: { breadcrumb: 'Stationary Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'stationary-used',
        data: { breadcrumb: 'Stationary Used' },
        loadComponent: () => import('./stationary/stationary-used.component').then((m) => m.StationaryUsedComponent)
    },
    {
        path: 'stationary-unused',
        data: { breadcrumb: 'Stationary Unused' },
        loadComponent: () => import('./stationary/stationary-unused.component').then((m) => m.StationaryUnusedComponent)
    },
    {
        path: 'material',
        data: { breadcrumb: 'Customer Material' },
        loadComponent: () => import('./material/material.component').then((m) => m.MaterialComponent)
    },
    {
        path: 'material/material-form',
        data: { breadcrumb: 'Customer Material Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'service',
        data: { breadcrumb: 'Service' },
        loadComponent: () => import('./service-master/service-master.component').then((m) => m.ServiceMasterComponent)
    },
    {
        path: 'service/service-master-form',
        data: { breadcrumb: 'Service/Sub Service Master Form' },
        loadComponent: () => import('./service-master/service-master-form/service-master-form.component').then((m) => m.ServiceMasterFormComponent)
    },
    {
        path: 'job/job-master-form',
        data: { breadcrumb: 'Job/Activity Master Form' },
        loadComponent: () => import('./job/job-master-form/job-master-form.component').then((m) => m.JobMasterFormComponent)
    },
    {
        path: 'service/service-edit',
        data: { breadcrumb: 'Service/Sub Service Master Form' },
        loadComponent: () => import('./service-master/service-edit.component').then((m) => m.ServiceEditComponent)
    },
    {
        path: 'employee',
        data: { breadcrumb: 'Employee Master' },
        loadComponent: () => import('./employee/employee.component').then((m) => m.EmployeeComponent)
    },
    {
        path: 'employee/employee-form',
        data: { breadcrumb: 'Employee Master Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'change-log-configuration',
        data: { breadcrumb: 'Change Log Configuration' },
        loadComponent: () => import('./change-log-configuration/change-log-configuration.component').then((m) => m.ChangeLogConfigurationComponent)
    },
    {
        path: 'schedule',
        data: { breadcrumb: 'Schedule Master' },
        loadComponent: () => import('./schedule/schedule.component').then((m) => m.ScheduleComponent)
    },
    {
        path: 'schedule/schedule-form',
        data: { breadcrumb: 'Schedule Master Form' },
        loadComponent: () => import('./schedule/schedule-form/schedule-form.component').then((m) => m.ScheduleFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'charge-hierarchy',
        data: { breadcrumb: 'Charge Hierarchy' },
        loadComponent: () => import('./charge-hierarchy/charge-hierarchy.component').then((m) => m.ChargeHierarchyComponent)
    },
    {
        path: 'transaction',
        data: { breadcrumb: 'Transaction Configuration' },
        loadComponent: () => import('./transaction/transaction.component').then((m) => m.TransactionComponent)
    },
    {
        path: 'transaction/transaction-form',
        data: { breadcrumb: 'Transaction Configuration Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'face-log',
        data: { breadcrumb: 'Face Registration Log' },
        loadComponent: () => import('./face-log/face-log.component').then((m) => m.FaceLogComponent)
    },
    {
        path: 'face-log-form/:id',
        data: { breadcrumb: 'Face Registration Log Form' },
        loadComponent: () => import('./face-log/face-log-form/face-log-form.component').then((m) => m.FaceLogFormComponent)
    },
    {
        path: 'job-form',
        data: { breadcrumb: 'Job Master Form' },
        loadComponent: () => import('./job-form/job-form.component').then((m) => m.JobFormComponent)
    },
    {
        path: 'job-form/form',
        data: { breadcrumb: 'Job Master Form' },
        loadComponent: () => import('./job-form/form/form.component').then((m) => m.FormComponent)
    },
    {
        path: 'job-form/upsert-activity',
        data: { breadcrumb: 'Upsert Activity' },
        loadComponent: () => import('./job-form/upsert-activity-form/upsert-activity-form.component').then((m) => m.UpsertActivityFormComponent)
    },
    {
        path: 'auto-mail-config',
        data: { breadcrumb: 'Auto Mail Configuration' },
        loadComponent: () => import('./auto-mail-config/auto-mail-config.component').then((m) => m.AutoMailConfigComponent)
    },
    {
        path: 'auto-mail-config/auto-mail-config-form',
        data: { breadcrumb: 'Auto Mail Configuration Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    },
    {
        path: 'sla-master',
        data: { breadcrumb: 'SLA Master' },
        loadComponent: () => import('./sla-master/sla-master.component').then((m) => m.SlaMasterComponent)
    },
    {
        path: 'sla-master/sla-master-form',
        data: { breadcrumb: 'SLA Master Form' },
        loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
        canActivate: [FormAccessGuard]
    }
];
