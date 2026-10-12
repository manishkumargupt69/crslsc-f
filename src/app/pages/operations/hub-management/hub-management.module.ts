import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { DropdownModule } from 'primeng/dropdown';
import { CalendarModule } from 'primeng/calendar';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { RouterModule, Routes } from '@angular/router';

const routes: Routes = [
  { path: '', loadComponent: () => import('./hub-management-landing.component').then((m) => m.HubManagementLandingComponent) },
  { path: 'receipt', loadComponent: () => import('./hub-receipt/hub-receipt.component').then((m) => m.HubReceiptComponent) },
  { path: 'loading', loadComponent: () => import('./hub-loading/hub-loading.component').then((m) => m.HubLoadingComponent) },
  { path: 'inventory', data: { breadcrumb: 'Consignment Inventory' }, loadComponent: () => import('./hub-inventory/hub-inventory.component').then((m) => m.HubInventoryComponent) },
  { path: 'freight-conversion', loadComponent: () => import('./freight-conversion/freight-conversion.component').then((m) => m.FreightConversionComponent) },
  { path: 'consolidate', loadComponent: () => import('./freight-consolidation/consolidate/freight-consolidate.component').then((m) => m.FreightConsolidateComponent) },
  { path: 'deconsolidate', loadComponent: () => import('./freight-consolidation/deconsolidate/freight-deconsolidate.component').then((m) => m.FreightDeconsolidateComponent) },
  { path: 'bay-transfer', loadComponent: () => import('./baytransfer/baytransfer.component').then((m) => m.BayTransferListComponent) },
  { path: 'collection-summary', loadComponent: () => import('./collection-summary/collection-summary.component').then((m) => m.CollectionSummaryComponent) },
  { path: 'failed-delivery', loadComponent: () => import('./failed-delivery/failed-delivery.component').then((m) => m.FailedDeliveryComponent) },
  { path: 'consolidation', loadComponent: () => import('./consolidation/consolidation.component').then((m) => m.ConsolidationComponent) }
];

@NgModule({
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    TableModule,
    DropdownModule,
    CalendarModule,
    ButtonModule,
    InputTextModule,
    RouterModule.forChild(routes)
  ]
})
export class HubManagementModule { }
