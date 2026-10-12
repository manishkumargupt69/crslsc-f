import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { CheckboxModule } from 'primeng/checkbox';
import { ButtonModule } from 'primeng/button';
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { _isValidDateTime } from 'node_modules/ag-grid-community/dist/types/src/utils/date';

export interface ColumnSetting {
  field: string;
  headerName: string;
  visible: boolean;
  order?: number;
  sortable?: boolean;
  filter?: boolean | string;
  filterType?: string;
  filterValues?: string[];
  width?: number | null;
  textAlign?: string;
  isNested?: boolean;
  isHyperLink?: boolean;
  isHtml?: boolean;
  nestedHeaders?: ColumnSetting[];
  isDate?: boolean;
  isDateTime?: boolean;
  isEditable?: boolean;
  masked?: boolean;
  tooltipCallback?: (params: any) => string;
  nestedTooltipCallback?: (params: any) => string;
}

@Component({
  selector: 'app-column-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, DialogModule, InputTextModule, CheckboxModule, ButtonModule, DragDropModule],
  template: `
   <p-dialog
    [(visible)]="visible"
    [modal]="true"
    header="Customize Columns"
    [style]="{ width: '480px', maxWidth: '92vw' }"
    [contentStyle]="{ padding: '0.75rem 1rem' }"
    (onHide)="onClose()">
    
      <div
        cdkDropList
        [cdkDropListData]="columnSettings"
        (cdkDropListDropped)="dropColumn($event)"
        class="column-settings-list"
      >
        <div
          *ngFor="let col of columnSettings; trackBy: trackByField"
          cdkDrag
          class="column-settings-row"
        >
          <button
            pButton
            icon="pi pi-bars"
            class="column-settings-drag-handle"
            cdkDragHandle
          ></button>
          <p-checkbox [(ngModel)]="col.visible" [binary]="true"></p-checkbox>
          <span class="column-settings-field">{{ col.field }}</span>
          <input pInputText [(ngModel)]="col.headerName" placeholder="Column label" class="column-settings-input" />
        </div>
      </div>

      <ng-template pTemplate="footer">
        <button pButton label="Cancel" icon="pi pi-times" (click)="onClose()" class="p-button-text"></button>
        <button pButton label="Save" icon="pi pi-check" (click)="onSave()" [disabled]="!columnSettings.length"></button>
      </ng-template>
    </p-dialog>
  `,
  styleUrl: './ColumnSetting.component.scss'
})
export class ColumnSettingsComponent {
  @Input() visible = false;
  @Input() columnSettings: ColumnSetting[] = [];
  @Input() tableName = '';

  @Output() save = new EventEmitter<ColumnSetting[]>();
  @Output() close = new EventEmitter<void>();

  dropColumn(event: CdkDragDrop<ColumnSetting[]>) {
    moveItemInArray(this.columnSettings, event.previousIndex, event.currentIndex);
    this.columnSettings = this.columnSettings.map((setting, index) => ({
      ...setting,
      order: index
    }));
  }

  onSave() {
    this.save.emit(this.columnSettings.map((setting, index) => ({
      ...setting,
      order: index
    })));
  }

  onClose() {
    this.close.emit();
  }

  trackByField(index: number, setting: ColumnSetting) {
    return setting.field || index;
  }
}
