import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
// Angular Material example import (add more as needed)
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
// PrimeNG example import (add more as needed)
// import { ButtonModule } from 'primeng/button';

// Shared components
import { ActionToolbarComponent } from './action-toolbar.component';
import { ColumnSettingsComponent } from './ColumnSetting.component';
import { ExportButtonsComponent } from './export-button.component';
import { GlobalSearchComponent } from './global-search.component';
// ...import other shared components as needed

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatProgressSpinnerModule,
    ActionToolbarComponent,
    ColumnSettingsComponent,
    ExportButtonsComponent,
    GlobalSearchComponent,
    // ButtonModule, // Example PrimeNG module
    // ...add other modules as needed
  ],
  exports: [
    ActionToolbarComponent,
    ColumnSettingsComponent,
    ExportButtonsComponent,
    GlobalSearchComponent,
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatProgressSpinnerModule,
    // ButtonModule, // Example PrimeNG module
    // ...add other modules/components as needed
  ]
})
export class SharedModule {} 