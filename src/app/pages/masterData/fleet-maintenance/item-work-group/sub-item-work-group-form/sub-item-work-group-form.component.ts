import { Component, inject, ViewChild, OnInit, AfterViewInit, ViewEncapsulation, TemplateRef, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { FormsModule } from '@angular/forms';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { Router } from '@angular/router';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { NavigationDataService } from '@/shared/services/navigation-data.service';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TooltipModule } from 'primeng/tooltip';
import { DropdownModule } from 'primeng/dropdown';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { FleetMaintenanceService } from '../../fleet-maintenance.service';
import { QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-sub-item-work-group-form',
  standalone: true,
  imports: [
    CommonModule,
    DialogModule,
    ButtonModule,
    DropdownModule,
    InputTextModule,
    FormsModule,
    TooltipModule,
    ConfirmDialogModule,
    LazyDropdownComponent,
    SortableFilterTableComponent
  ],
  templateUrl: './sub-item-work-group-form.component.html',
  styleUrl: './sub-item-work-group-form.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class SubItemWorkGroupFormComponent implements OnInit, AfterViewInit {
  @ViewChild('sortableTable') sortableTable!: SortableFilterTableComponent;
  @ViewChild('lineNoCol', { static: false }) lineNoCol!: TemplateRef<any>;
  @ViewChild('subGroupCol', { static: false }) subGroupCol!: TemplateRef<any>;
  @ViewChild('descCol', { static: false }) descCol!: TemplateRef<any>;
  @ViewChild('actionCol', { static: false }) actionCol!: TemplateRef<any>;
  @ViewChild('subGroupHeader', { static: false }) subGroupHeader!: TemplateRef<any>;

  public isEditMode = false;
  viewOnly = false;

  private commonFunctionService = inject(CommonFunctionService);
  private fleetMaintenanceService = inject(FleetMaintenanceService);
  private router = inject(Router);
  private navigationDataService = inject(NavigationDataService);
  private utilityService = inject(UtilityService);
  private cdr = inject(ChangeDetectorRef);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  isMobile = false;
  showDeleteDialog: boolean = false;
  deleteTarget: any = null;
  isSaving = false;

  mainFormErrorMessage: string = '';
  errorMessage: string = '';

  selectedSubItemGroups: any[] = [];
  editingRow: any = null;

  cellTemplatesMap: { [key: string]: TemplateRef<any> } = {};
  headerTemplatesMap: { [key: string]: TemplateRef<any> } = {};
  tableColumns: SortableFilterColumn[] = [];

  optionsMap: { [key: string]: any[] } = {
    itemWorkGroupMasterId: []
  };

  model: any = { itemWorkGroupMasterId: '' };
  loading = true;

  subGroupEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;

  get hasActiveEdit(): boolean {
    return !!this.editingRow || this.selectedSubItemGroups.some((s: any) => s.editing || !s.id);
  }

  get subGroupPayload(): any {
    return {
      filters: { codeType: 'itemWorkSubGroup' },
      sortBy: 'codeValue',
      sortOrder: 'asc',
      select: {
        id: true,
        codeValue: true,
        codeType: true
      }
    };
  }

  ngOnInit(): void {
    this.initColumns();
    const nav = window.history.state;
    if (nav && nav.viewOnly) {
      this.viewOnly = true;
    }

    const formData = this.navigationDataService.getData() || nav?.row || null;
    if (formData) {
      this.model = { ...this.model, ...formData };
      if (formData.id) {
        this.model.itemWorkGroupMasterId = formData.id;
        this.isEditMode = true;
      }
    }

    this.checkMobile();
    window.addEventListener('resize', this.checkMobile.bind(this));

    if (this.model.itemWorkGroupMasterId) {
      this.onItemWorkGroupChange();
    } else {
      this.loading = false;
    }
  }

  ngAfterViewInit(): void {
    this.cellTemplatesMap = {
      lineNo: this.lineNoCol,
      itemWorkSubGroupId: this.subGroupCol,
      description: this.descCol
    };
    this.headerTemplatesMap = {
      itemWorkSubGroupId: this.subGroupHeader
    };
    this.cdr.markForCheck();
  }

  initColumns(): void {
    this.tableColumns = [
      {
        key: 'lineNo',
        header: '#',
        sortable: false,
        filterable: false,
        minWidth: '3.5rem',
        align: 'center'
      },
      {
        key: 'itemWorkSubGroupId',
        header: this.t('label.subItemGroup', 'Sub Item Group'),
        sortable: true,
        filterable: true,
        minWidth: '16rem',
        getValue: (row: any) => this.getQuickCodeName(row)
      },
      {
        key: 'description',
        header: this.t('label.description', 'Description'),
        sortable: true,
        filterable: true,
        minWidth: '18rem',
        getValue: (row: any) => row.description || ''
      }
    ];
  }

  checkMobile() {
    this.isMobile = window.innerWidth <= 768;
  }

  onItemWorkGroupChange() {
    if (!this.model.itemWorkGroupMasterId) {
      this.selectedSubItemGroups = [];
      this.editingRow = null;
      this.cdr.markForCheck();
      return;
    }
    const payload = {
      include: { itemWorkSubGroup: true }
    };
    this.fleetMaintenanceService.getItemWorkGroupDetails(this.model.itemWorkGroupMasterId, payload).subscribe({
      next: (response: any) => {
        const p = response?.data?.data;
        if (p) {
          const displayName = p.itemWorkGroup?.codeValue || p.itemWorkGroup?.description || p.description || p.name || 'Unknown';
          this.optionsMap['itemWorkGroupMasterId'] = [{ id: p.id, name: displayName }];
        }

        const subPayload = {
          select: {
            id: true,
            itemWorkGroupMasterId: true,
            itemWorkSubGroupId: true,
            itemWorkSubGroupName: true,
            description: true,
            itemWorkSubGroup: {
              select: {
                id: true,
                codeValue: true
              }
            }
          },
          filters: { itemWorkGroupMasterId: this.model.itemWorkGroupMasterId }
        };
        this.fleetMaintenanceService.getAllItemWorkSubGroup(subPayload).subscribe({
          next: (subResponse: any) => {
            const rawList = subResponse?.data?.data || subResponse?.data || [];
            const subGroups = Array.isArray(rawList) ? rawList : [];
            this.selectedSubItemGroups = subGroups.map((sub: any) => {
              const subGroupName = sub.itemWorkSubGroup?.codeValue || sub.itemWorkSubGroupName || '';
              const subGroupId = sub.itemWorkSubGroupId || sub.itemWorkSubGroup?.id || null;
              return {
                id: sub.id,
                itemWorkGroupMasterId: sub.itemWorkGroupMasterId,
                itemWorkSubGroupId: subGroupId,
                itemWorkSubGroupName: subGroupName,
                itemWorkSubGroup: sub.itemWorkSubGroup || (subGroupId ? { id: subGroupId, codeValue: subGroupName } : null),
                description: sub.description || '',
                selectedSubGroupOption: subGroupId
                  ? { id: subGroupId, codeValue: subGroupName }
                  : null,
                editing: false
              };
            });
            this.loading = false;
            this.editingRow = null;
            this.cdr.markForCheck();
          },
          error: (err: any) => {
            this.loading = false;
            this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToFetchSubItemGroups', 'Failed to fetch sub item groups.'));
            this.cdr.markForCheck();
          }
        });
      },
      error: (err: any) => {
        this.loading = false;
        this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToFetchItemWorkGroupDetails', 'Failed to fetch item work group details.'));
        this.cdr.markForCheck();
      }
    });
  }

  addNewSubItemRow(): void {
    if (this.hasActiveEdit) {
      this.utilityService.showWarn(
        this.t('errorMessages.completeCurrentRowFirst', 'Please save or cancel the current item before adding a new one.')
      );
      return;
    }

    if (this.sortableTable) {
      if (this.sortableTable.hasActiveFilters) {
        this.sortableTable.clearAllFilters();
      }
      if (this.sortableTable.hasActiveSort) {
        this.sortableTable.clearAllSorts();
      }
    }

    const newSubItem = {
      id: null,
      itemWorkSubGroupId: null,
      itemWorkSubGroupName: '',
      itemWorkSubGroup: null,
      description: '',
      selectedSubGroupOption: null,
      editing: true
    };
    this.selectedSubItemGroups = [newSubItem, ...this.selectedSubItemGroups];
    this.editingRow = newSubItem;
    this.cdr.markForCheck();
  }

  editSubItemRow(sub: any): void {
    if (this.hasActiveEdit) {
      this.utilityService.showWarn(
        this.t('errorMessages.completeCurrentRowFirst', 'Please save or cancel the current item before adding a new one.')
      );
      return;
    }
    const codeValue = sub.itemWorkSubGroup?.codeValue || sub.itemWorkSubGroupName || sub.selectedSubGroupOption?.codeValue || '';
    if (sub.itemWorkSubGroupId && (!sub.selectedSubGroupOption || !sub.selectedSubGroupOption.codeValue)) {
      sub.selectedSubGroupOption = {
        id: sub.itemWorkSubGroupId,
        codeValue: codeValue
      };
    }
    if (!sub.itemWorkSubGroupName && codeValue) {
      sub.itemWorkSubGroupName = codeValue;
    }
    sub._original = {
      itemWorkSubGroupId: sub.itemWorkSubGroupId,
      itemWorkSubGroupName: sub.itemWorkSubGroupName,
      itemWorkSubGroup: sub.itemWorkSubGroup,
      description: sub.description,
      selectedSubGroupOption: sub.selectedSubGroupOption ? { ...sub.selectedSubGroupOption } : null
    };
    sub.editing = true;
    this.editingRow = sub;
    this.selectedSubItemGroups = [...this.selectedSubItemGroups];
    this.cdr.markForCheck();
  }

  onSubGroupValueChange(sub: any, subGroupId: any): void {
    sub.itemWorkSubGroupId = subGroupId;
    if (!subGroupId) {
      sub.selectedSubGroupOption = null;
      sub.itemWorkSubGroupName = '';
      sub.itemWorkSubGroup = null;
    }
  }

  onSubGroupSelect(sub: any, option: any): void {
    sub.selectedSubGroupOption = option;
    sub.itemWorkSubGroupName = option?.codeValue || '';
    sub.itemWorkSubGroup = option ? { id: option.id, codeValue: option.codeValue } : null;
  }

  saveSubItemEdit(sub: any): void {
    if (!sub.itemWorkSubGroupId) {
      this.utilityService.showWarn(
        this.t('errorMessages.subItemRequired', 'Please select an Item Work Sub Group.')
      );
      return;
    }

    // Check for duplicate quick code selected
    const isDuplicate = this.selectedSubItemGroups.some(
      (s: any) => s !== sub && s.itemWorkSubGroupId === sub.itemWorkSubGroupId
    );
    if (isDuplicate) {
      this.utilityService.showWarn(
        this.t('errorMessages.subItemDuplicate', 'Duplicate sub group selection is not allowed.')
      );
      return;
    }

    this.isSaving = true;
    const payload = {
      itemWorkSubGroupId: sub.itemWorkSubGroupId,
      itemWorkSubGroupName: sub.itemWorkSubGroupName || sub.itemWorkSubGroup?.codeValue || '',
      description: sub.description || '',
      itemWorkGroupMasterId: this.model.itemWorkGroupMasterId
    };

    if (!sub.id) {
      this.fleetMaintenanceService.addItemWorkSubGroup(payload).subscribe({
        next: () => {
          this.isSaving = false;
          delete sub._original;
          sub.editing = false;
          this.editingRow = null;
          this.onItemWorkGroupChange();
        },
        error: () => {
          this.isSaving = false;
          this.cdr.markForCheck();
        }
      });
    } else {
      this.fleetMaintenanceService.updateItemWorkSubGroup(sub.id, payload).subscribe({
        next: () => {
          this.isSaving = false;
          delete sub._original;
          sub.editing = false;
          this.editingRow = null;
          this.onItemWorkGroupChange();
        },
        error: () => {
          this.isSaving = false;
          this.cdr.markForCheck();
        }
      });
    }
  }

  cancelSubItemEdit(sub: any): void {
    if (!sub.id) {
      this.selectedSubItemGroups = this.selectedSubItemGroups.filter(s => s !== sub);
    } else {
      if (sub._original) {
        sub.itemWorkSubGroupId = sub._original.itemWorkSubGroupId;
        sub.itemWorkSubGroupName = sub._original.itemWorkSubGroupName;
        sub.itemWorkSubGroup = sub._original.itemWorkSubGroup;
        sub.description = sub._original.description;
        sub.selectedSubGroupOption = sub._original.selectedSubGroupOption;
        delete sub._original;
      }
      sub.editing = false;
    }
    this.editingRow = null;
    this.selectedSubItemGroups = [...this.selectedSubItemGroups];
    this.cdr.markForCheck();
  }

  confirmDeleteSubItemRow(sub: any): void {
    this.deleteTarget = sub;
    this.showDeleteDialog = true;
  }

  handleDeleteConfirmed(): void {
    if (this.deleteTarget) {
      this.deleteSubItemRow(this.deleteTarget);
      this.showDeleteDialog = false;
      this.deleteTarget = null;
    }
  }

  handleDeleteCancelled(): void {
    this.showDeleteDialog = false;
    this.deleteTarget = null;
  }

  deleteSubItemRow(sub: any): void {
    if (sub.id) {
      this.fleetMaintenanceService.deleteItemWorkSubGroup(sub.id).subscribe({
        next: () => {
          this.selectedSubItemGroups = this.selectedSubItemGroups.filter(s => s !== sub);
          this.cdr.markForCheck();
        }
      });
    } else {
      this.selectedSubItemGroups = this.selectedSubItemGroups.filter(s => s !== sub);
      this.editingRow = null;
      this.cdr.markForCheck();
    }
  }

  getQuickCodeName(sub: any): string {
    return sub?.selectedSubGroupOption?.codeValue
      || sub?.itemWorkSubGroup?.codeValue
      || sub?.itemWorkSubGroupName
      || '';
  }

  onBack(): void {
    this.router.navigate(['/masterData/fleet-maintenance/item-work-group']);
  }
}