import { Component, inject, OnInit, AfterViewInit, ViewChild, ViewEncapsulation, TemplateRef, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { DialogModule } from 'primeng/dialog';
import { TooltipModule } from 'primeng/tooltip';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { TranslationService } from '@/core/i18n/translation.service';
import { InventoryService } from '../../inventory.service';
import { ItemGroupService } from '../itemGroup.service';
import { ACCOUNT_MASTER_ENDPOINTS, ITEM_GROUP_ENDPOINTS } from '@/apiEndPoint';

@Component({
  selector: 'app-item-sub-group-form',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
    DialogModule,
    TooltipModule,
    LazyDropdownComponent,
    SortableFilterTableComponent
  ],
  templateUrl: './item-sub-group-form.component.html',
  styleUrl: './item-sub-group-form.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class ItemSubGroupFormComponent implements OnInit, AfterViewInit {
  private inventoryService = inject(InventoryService);
  private itemGroupService = inject(ItemGroupService);
  private utilityService = inject(UtilityService);
  private router = inject(Router);
  private translationService = inject(TranslationService);
  private cdr = inject(ChangeDetectorRef);
  readonly t = this.translationService.translate.bind(this.translationService);

  @ViewChild('sortableTable') sortableTable!: SortableFilterTableComponent;
  @ViewChild('lineNoCol', { static: false }) lineNoCol!: TemplateRef<any>;
  @ViewChild('nameCol', { static: false }) nameCol!: TemplateRef<any>;
  @ViewChild('ledgerCol', { static: false }) ledgerCol!: TemplateRef<any>;
  @ViewChild('actionCol', { static: false }) actionCol!: TemplateRef<any>;
  @ViewChild('nameHeader', { static: false }) nameHeader!: TemplateRef<any>;
  @ViewChild('ledgerHeader', { static: false }) ledgerHeader!: TemplateRef<any>;

  cellTemplatesMap: { [key: string]: TemplateRef<any> } = {};
  headerTemplatesMap: { [key: string]: TemplateRef<any> } = {};
  tableColumns: SortableFilterColumn[] = [];

  model: any = { itemGroupId: null };
  selectedItemGroupSubGroups: any[] = [];
  itemGroupDepartment: string = '';
  itemGroupDesc: string = '';
  selectedItemGroupOption: any = null;

  isEditMode = false;
  viewOnly = false;
  showDeleteDialog = false;
  deleteTarget: any = null;
  editingSubGroup: any = null;
  isSaving = false;

  itemGroupEndpoint = ITEM_GROUP_ENDPOINTS.GET_ALL;
  ledgerEndpoint = ACCOUNT_MASTER_ENDPOINTS.GET_ALL;

  get hasActiveEdit(): boolean {
    return !!this.editingSubGroup || this.selectedItemGroupSubGroups.some((s: any) => s.editing || !s.id);
  }

  get itemGroupPayload(): any {
    return {
      sortBy: 'nameCode',
      sortOrder: 'asc',
      select: {
        id: true,
        nameCode: true,
        description: true,
        department: { select: { nameCode: true } }
      }
    };
  }

  get ledgerPayload(): any {
    return {
      sortBy: 'accountLedgerName',
      sortOrder: 'asc',
      select: {
        id: true,
        accountLedgerName: true
      }
    };
  }

  ngOnInit(): void {
    this.initColumns();
    const nav = window.history.state;
    if (nav?.viewOnly) {
      this.viewOnly = true;
    }
    if (nav?.row) {
      const row = nav.row;
      // Supports navigation from both item-group list (row = item group) and item-sub-group list (row = sub group)
      this.model.itemGroupId = row.itemGroupId || row.id;
      this.isEditMode = true;
      this.itemGroupDepartment =
        row.itemGroup?.department?.nameCode || row.department?.nameCode || '';
      this.itemGroupDesc = row.itemGroup?.description || row.description || '';
      this.selectedItemGroupOption = {
        id: this.model.itemGroupId,
        nameCode: row.itemGroup?.nameCode || row.nameCode || '',
        description: this.itemGroupDesc,
        department: { nameCode: this.itemGroupDepartment }
      };
      this.loadSubGroups();
    }
  }

  ngAfterViewInit(): void {
    this.cellTemplatesMap = {
      lineNo: this.lineNoCol,
      itemSubGroupName: this.nameCol,
      ledgerId: this.ledgerCol
    };
    this.headerTemplatesMap = {
      itemSubGroupName: this.nameHeader,
      ledgerId: this.ledgerHeader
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
        key: 'itemSubGroupName',
        header: this.t('label.name', 'Name'),
        sortable: true,
        filterable: true,
        minWidth: '16rem',
        getValue: (row: any) => row.itemSubGroupName || ''
      },
      {
        key: 'ledgerId',
        header: this.t('label.ledgerAccount', 'Ledger Account'),
        sortable: true,
        filterable: true,
        minWidth: '18rem',
        getValue: (row: any) => row.ledgerName || row.selectedLedgerOption?.accountLedgerName || ''
      }
    ];
  }

  onItemGroupValueChange(itemGroupId: any): void {
    this.model.itemGroupId = itemGroupId;
    this.selectedItemGroupSubGroups = [];
    this.editingSubGroup = null;
    this.loadSubGroups();
  }

  onItemGroupSelect(option: any): void {
    this.selectedItemGroupOption = option;
    this.itemGroupDepartment = option?.department?.nameCode || '';
    this.itemGroupDesc = option?.description || '';
  }

  loadSubGroups(): void {
    if (!this.model.itemGroupId) {
      return;
    }
    const payload = {
      filters: { itemGroupId: this.model.itemGroupId },
      sortBy: 'createdAt',
      sortOrder: 'asc',
      include: { ledger: { select: { accountLedgerName: true, id: true } } }
    };
    this.inventoryService.getItemSubGroup(payload).subscribe({
      next: (response: any) => {
        const subGroups = response?.data?.data || [];
        this.selectedItemGroupSubGroups = subGroups.map((s: any) => ({
          id: s.id,
          itemSubGroupName: s.itemSubGroupName || s.name || '',
          ledgerId: s.ledgerId || null,
          ledgerName: s.ledger?.accountLedgerName || '',
          selectedLedgerOption: s.ledger ? { ...s.ledger, id: s.ledgerId } : null,
          editing: false
        }));
        this.editingSubGroup = null;
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.utilityService.showError(
          err?.error?.message || this.t('errorMessages.failedToFetchDetails', 'Failed to load sub groups.')
        );
      }
    });
  }

  addNewSubGroupRow(): void {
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

    const newRow = {
      id: null,
      itemSubGroupName: '',
      ledgerId: null,
      ledgerName: '',
      selectedLedgerOption: null,
      editing: true
    };
    this.selectedItemGroupSubGroups = [newRow, ...this.selectedItemGroupSubGroups];
    this.editingSubGroup = newRow;
    this.cdr.markForCheck();
  }

  editSubGroupRow(sub: any): void {
    if (this.hasActiveEdit) {
      this.utilityService.showWarn(
        this.t('errorMessages.completeCurrentRowFirst', 'Please save or cancel the current item before adding a new one.')
      );
      return;
    }
    if (!sub.id) {
      sub.editing = true;
      this.editingSubGroup = sub;
      this.selectedItemGroupSubGroups = [...this.selectedItemGroupSubGroups];
      this.cdr.markForCheck();
      return;
    }
    const payload = {
      include: {
        ledger: { select: { id: true, accountLedgerName: true } }
      }
    };

    this.itemGroupService.detailItemSubGroup(sub.id, payload).subscribe({
      next: (res: any) => {
        const data = res?.data?.data || {};
        sub.itemSubGroupName = data?.itemSubGroupName || sub.itemSubGroupName;
        sub.ledgerId = data?.ledgerId || sub.ledgerId || null;
        sub.ledgerName = data?.ledger?.accountLedgerName || sub.ledgerName || '';
        sub.selectedLedgerOption = data?.ledger
          ? { ...data.ledger, id: data.ledgerId }
          : sub.selectedLedgerOption;

        sub.editing = true;
        this.editingSubGroup = sub;
        this.selectedItemGroupSubGroups = [...this.selectedItemGroupSubGroups];
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.utilityService.showError(
          err?.error?.message || this.t('errorMessages.failedToFetchDetails', 'Failed to fetch details.')
        );
      }
    });
  }

  saveSubGroupEdit(sub: any): void {
    if (!sub.itemSubGroupName || sub.itemSubGroupName.trim() === '') {
      this.utilityService.showWarn(
        this.t('errorMessages.subGroupNameRequired', 'Please enter a name for the item sub group.')
      );
      return;
    }
    if (!sub.ledgerId) {
      this.utilityService.showWarn(
        this.t('errorMessages.subGroupLedgerRequired', 'Please select a ledger account.')
      );
      return;
    }
    const nameToCheck = sub.itemSubGroupName.trim().toLowerCase();
    const isDuplicate = this.selectedItemGroupSubGroups.some(
      (s: any) => s !== sub && s.itemSubGroupName && s.itemSubGroupName.trim().toLowerCase() === nameToCheck
    );
    if (isDuplicate) {
      this.utilityService.showWarn(
        this.t('errorMessages.subGroupDuplicate', 'Duplicate sub group name is not allowed.')
      );
      return;
    }

    this.isSaving = true;
    const payload = {
      itemSubGroupName: sub.itemSubGroupName.trim(),
      itemGroupId: this.model.itemGroupId,
      itemGroupDepartment: this.itemGroupDepartment,
      itemGroupDesc: this.itemGroupDesc,
      ledgerId: sub.ledgerId
    };

    if (!sub.id) {
      this.itemGroupService.addItemSubGroup(payload).subscribe({
        next: () => {
          this.isSaving = false;
          sub.editing = false;
          this.editingSubGroup = null;
          this.loadSubGroups();
        },
        error: () => {
          this.isSaving = false;
          this.cdr.markForCheck();
        }
      });
    } else {
      this.itemGroupService.updateItemSubGroup(sub.id, payload).subscribe({
        next: () => {
          this.isSaving = false;
          sub.editing = false;
          this.editingSubGroup = null;
          this.loadSubGroups();
        },
        error: () => {
          this.isSaving = false;
          this.cdr.markForCheck();
        }
      });
    }
  }

  cancelSubGroupEdit(sub: any): void {
    if (!sub.id) {
      this.selectedItemGroupSubGroups = this.selectedItemGroupSubGroups.filter(s => s !== sub);
    } else {
      sub.editing = false;
      this.loadSubGroups();
    }
    this.editingSubGroup = null;
    this.selectedItemGroupSubGroups = [...this.selectedItemGroupSubGroups];
    this.cdr.markForCheck();
  }

  confirmDeleteSubGroupRow(sub: any): void {
    this.deleteTarget = sub;
    this.showDeleteDialog = true;
  }

  handleDeleteConfirmed(): void {
    if (this.deleteTarget) {
      this.deleteSubGroupRow(this.deleteTarget);
      this.showDeleteDialog = false;
      this.deleteTarget = null;
    }
  }

  handleDeleteCancelled(): void {
    this.showDeleteDialog = false;
    this.deleteTarget = null;
  }

  deleteSubGroupRow(sub: any): void {
    if (sub.id) {
      this.itemGroupService.deleteItemSubGroup([sub.id]).subscribe({
        next: () => {
          this.selectedItemGroupSubGroups = this.selectedItemGroupSubGroups.filter(s => s !== sub);
          this.cdr.markForCheck();
        }
      });
    } else {
      this.selectedItemGroupSubGroups = this.selectedItemGroupSubGroups.filter(s => s !== sub);
      this.editingSubGroup = null;
      this.cdr.markForCheck();
    }
  }

  onLedgerValueChange(sub: any, ledgerId: any): void {
    sub.ledgerId = ledgerId;
    if (!ledgerId) {
      sub.ledgerName = '';
      sub.selectedLedgerOption = null;
    }
  }

  onLedgerSelect(sub: any, option: any): void {
    sub.selectedLedgerOption = option;
    sub.ledgerName = option?.accountLedgerName || '';
    if (option?.id) {
      sub.ledgerId = option.id;
    }
  }

  onBack(): void {
    this.router.navigate(['/masterData/inventory/item-group']);
  }
}
