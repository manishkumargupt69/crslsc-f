import { TranslationService } from '@/core/i18n/translation.service';
import { Component, inject, OnInit, AfterViewInit, ViewChild, TemplateRef, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { TooltipModule } from 'primeng/tooltip';
import { UtilityService } from '@/layout/service/utility.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { WorkItemSkillMappingService } from '../work-item-skill-mapping-form/work-item-skill-mapping.service';
import { ApiClientService } from '@/core/api/api-client.service';
import { NavigationDataService } from '@/shared/services/navigation-data.service';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';

@Component({
  selector: 'app-sub-work-item-form',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    ButtonModule,
    InputTextModule,
    MultiSelectModule,
    TooltipModule,
    LazyDropdownComponent,
    SortableFilterTableComponent
  ],
  templateUrl: './sub-work-item-form.component.html'
})
export class SubWorkItemFormComponent implements OnInit, AfterViewInit {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  private router = inject(Router);
  private utilityService = inject(UtilityService);
  private mappingService = inject(WorkItemSkillMappingService);
  private apiClient = inject(ApiClientService);
  private navigationDataService = inject(NavigationDataService);
  private cdr = inject(ChangeDetectorRef);
  parentRow: any = null;
  workGroupLabel = '';
  workItems: any[] = [];
  editingRow: any = null;
  viewOnly = false;
  showDeleteDialog = false;
  deleteTarget: any = null;
  quickCodeEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;

  @ViewChild('lineNoCol', { static: false }) lineNoCol!: TemplateRef<any>;
  @ViewChild('workSubGroupCol', { static: false }) workSubGroupCol!: TemplateRef<any>;
  @ViewChild('workItemCol', { static: false }) workItemCol!: TemplateRef<any>;
  @ViewChild('workItemDescriptionCol', { static: false }) workItemDescriptionCol!: TemplateRef<any>;
  @ViewChild('skillIdCol', { static: false }) skillIdCol!: TemplateRef<any>;
  @ViewChild('labelIdCol', { static: false }) labelIdCol!: TemplateRef<any>;
  @ViewChild('timeTakenCol', { static: false }) timeTakenCol!: TemplateRef<any>; @ViewChild('actionCol', { static: false }) actionCol!: TemplateRef<any>;

  cellTemplatesMap: { [key: string]: TemplateRef<any> } = {};

  tableColumns: SortableFilterColumn[] = [
    { key: 'lineNo', header: '#', sortable: false, filterable: false, minWidth: '3.5rem', align: 'center' },
    {
      key: 'workSubGroupId',
      header: this.t('label.workSubGroup', 'Work Sub Group'),
      minWidth: '15rem',
      getValue: (row: any) => row._workSubGroupLabel || row._selectedWorkSubGroupOption?.codeValue || ''
    },
    {
      key: 'workItemId',
      header: this.t('label.workItem', 'Work Item'),
      minWidth: '15rem',
      getValue: (row: any) => row._workItemLabel || row._selectedWorkItemOption?.nameCode || ''
    },
    {
      key: 'workItemDescription',
      header: this.t('label.workItemDescription', 'Description'),
      minWidth: '15rem',
      getValue: (row: any) => row.workItemDescription || ''
    },
    {
      key: 'skillId',
      header: this.t('label.skill', 'Skill'),
      minWidth: '15rem',
      getValue: (row: any) => row._skillLabel || ''
    },
    {
      key: 'labelId',
      header: this.t('label.skillLevel', 'Skill Level'),
      minWidth: '12rem',
      getValue: (row: any) => row._labelLabel || ''
    },
    {
      key: 'timeTaken',
      header: this.t('label.timeTaken', 'Time Taken'),
      minWidth: '8rem',
      getValue: (row: any) => row.timeTaken ?? ''
    }
  ];

  workSubGroupTransform = (res: any) => {
    const data = res?.data?.data || res?.data || res || [];
    return data.map((item: any) => ({
      ...item,
      codeValue: item.itemWorkSubGroup?.codeValue || ''
    }));
  };

  workItemTransform = (res: any) => {
    const data = res?.data?.data || res?.data || res || [];
    return data.map((item: any) => ({ ...item }));
  };

  workGroupTransform = (res: any) => {
    const data = res?.data?.data || res?.data || res || [];
    return data.map((item: any) => ({
      ...item,
      displayLabel: item.itemWorkGroup?.codeValue || item.description || ''
    }));
  };

  ngOnInit(): void {
    const nav = window.history.state;
    if (nav?.viewOnly) {
      this.viewOnly = true;
    }

    const row = this.navigationDataService.getData() || nav?.row || null;
    if (row) {
      this.parentRow = row;
      this.workGroupLabel = row.workGroup?.itemWorkGroup?.codeValue
        || row.workGroup?.description
        || '';
      this.loadWorkItems();
    }
  }

  ngAfterViewInit(): void {
    this.cellTemplatesMap = {
      lineNo: this.lineNoCol,
      workSubGroupId: this.workSubGroupCol,
      workItemId: this.workItemCol,
      workItemDescription: this.workItemDescriptionCol,
      skillId: this.skillIdCol,
      labelId: this.labelIdCol,
      timeTaken: this.timeTakenCol
    };
    this.cdr.markForCheck();
  }

  loadWorkItems() {
    if (!this.parentRow?.id) return;

    this.mappingService.getDetails(this.parentRow.id).subscribe((res: any) => {
      const data = res?.data?.data || res?.data || res;
      if (!data) return;

      // Ensure workGroupId is present for sub-group filtering
      if (data.workGroup?.id) {
        this.parentRow.workGroupId = data.workGroup.id;
      }

      this.workGroupLabel = data.workGroup?.itemWorkGroup?.codeValue
        || data.workGroup?.description
        || this.workGroupLabel;

      this.workItems = (data.maintenanceWorkItems || []).map((item: any) => ({
        id: item.id,
        workSubGroupId: item.workSubGroup?.id || item.workSubGroupId,
        workItemId: item.workItem?.id || item.workItemId,
        workItemDescription: item.workItemDescription || '',
        editing: false,
        skillId: item.skill?.id || item.skillId || null,
        labelId: item.label?.id || item.labelId || null,
        timeTaken: item.timeTaken ?? null,
        _skillLabel: item.skill?.codeValue || '',
        _labelLabel: item.label?.codeValue || '',
        _selectedSkillOption: item.skill
          ? { id: item.skill.id, codeValue: item.skill.codeValue || '' }
          : null,
        _selectedLabelOption: item.label
          ? { id: item.label.id, codeValue: item.label.codeValue || '' }
          : null,
        _skillPayload: this.buildSkillPayload(item.workSubGroup?.id || item.workSubGroupId || null),
        _workSubGroupLabel: item.workSubGroup?.itemWorkSubGroup?.codeValue || '',
        _workItemLabel: item.workItem?.nameCode || item.workItem?.itemName || '',
        _selectedWorkSubGroupOption: item.workSubGroup
          ? { id: item.workSubGroup.id, codeValue: item.workSubGroup.itemWorkSubGroup?.codeValue || '' }
          : null,
        _selectedWorkItemOption: item.workItem
          ? { id: item.workItem.id, nameCode: item.workItem.nameCode || item.workItem.itemName || '' }
          : null,
        _workItemPayload: this.buildWorkItemPayload(item.workSubGroup?.id || null)
      }));
      this.cdr.markForCheck();
    });
  }

  buildWorkSubGroupPayload() {
    return {
      sortOrder: 'asc',
      sortBy: 'itemWorkSubGroup.codeValue',
      page: 0,
      limit: 100,
      select: { id: true, itemWorkSubGroup: { select: { id: true, codeValue: true } } },
      filters: this.parentRow?.workGroupId ? { itemWorkGroupMasterId: this.parentRow.workGroupId } : {}
    };
  }

  buildWorkItemPayload(workSubGroupId: string | null) {
    return {
      page: 0, limit: 25, sortBy: 'createdAt', sortOrder: 'desc',
      select: { id: true, nameCode: true, itemId: true, workSubGroupId: true },
      filters: workSubGroupId ? { workSubGroupId } : {}
    };
  }

  addNewRow() {
    if (this.workItems.some(w => w.editing)) {
      this.utilityService.showWarn(
        this.t('errorMessages.fillCurrentRow', 'Please fill the current row before adding a new one.')
      );
      return;
    }

    const newRow: any = {
      id: null,
      workSubGroupId: null,
      workItemId: null,
      workItemDescription: '',
      skillId: null,
      labelId: null,
      timeTaken: null,
      _skillLabel: '',
      _labelLabel: '',
      _selectedSkillOption: null,
      _selectedLabelOption: null,
      _skillPayload: this.buildSkillPayload(null),
      editing: true,
      _workSubGroupLabel: '',
      _workItemLabel: '',
      _skillsOptions: [],
      _selectedWorkSubGroupOption: null,
      _selectedWorkItemOption: null,
      _workItemPayload: this.buildWorkItemPayload(null)
    };

    this.workItems = [...this.workItems, newRow];
    this.editingRow = newRow;
    this.cdr.markForCheck();
  }

  editRow(row: any) {
    row.editing = true;
    this.editingRow = row;
    if (row.workSubGroupId) {
      if (!row._workItemPayload || !row._workItemPayload.filters?.workSubGroupId) {
        row._workItemPayload = this.buildWorkItemPayload(row.workSubGroupId);
      }
      if (!row._skillPayload || !row._skillPayload.filters?.details?.some?.workSubGroup?.id) {
        row._skillPayload = this.buildSkillPayload(row.workSubGroupId);
      }
    }
    this.workItems = [...this.workItems];
    this.cdr.markForCheck();
  }

  onWorkSubGroupSelect(row: any, option: any) {
    row._selectedWorkSubGroupOption = option;
    row._workSubGroupLabel = option?.codeValue || '';
    row.workItemId = null;
    row._selectedWorkItemOption = null;
    row._workItemLabel = '';
    row._workItemPayload = this.buildWorkItemPayload(option?.id || null);

    // reset skill since it depends on sub group
    row.skillId = null;
    row._selectedSkillOption = null;
    row._skillLabel = '';
    row._skillPayload = this.buildSkillPayload(option?.id || null);
  }
  onWorkItemSelect(row: any, option: any) {
    row._selectedWorkItemOption = option;
    row._workItemLabel = option?.nameCode || '';
  }

  onSkillSelect(row: any, option: any) {
    row._selectedSkillOption = option;
    row._skillLabel = option?.codeValue || '';
  }

  onLabelSelect(row: any, option: any) {
    row._selectedLabelOption = option;
    row._labelLabel = option?.codeValue || '';
  }

  buildSkillPayload(workSubGroupId: string | null) {
    return {
      page: 0, limit: 25, sortBy: 'createdAt', sortOrder: 'desc',
      select: {
        id: true,
        details: {
          select: {
            id: true,
            skillSets: {
              select: {
                skillSet: { select: { id: true, codeType: true, codeValue: true } }
              }
            }
          }
        }
      },
      filters: workSubGroupId ? { details: { some: { workSubGroup: { id: workSubGroupId } } } } : {}
    };
  }

  skillTransform = (res: any) => {
    const data = res?.data?.data || res?.data || res || [];
    const allSkillSets: any[] = [];
    if (Array.isArray(data)) {
      data.forEach((item: any) => {
        if (Array.isArray(item.details)) {
          item.details.forEach((d: any) => {
            if (Array.isArray(d.skillSets)) {
              d.skillSets.forEach((s: any) => {
                if (s.skillSet?.id) allSkillSets.push(s.skillSet);
              });
            }
          });
        }
      });
    }
    return Array.from(new Map(allSkillSets.map((x: any) => [x.id, x])).values());
  };

  buildLabelPayload() {
    return {
      sortOrder: 'asc',
      sortBy: 'codeValue',
      filters: { codeType: 'SkillLevel' },
      select: { codeValue: true, id: true }
    };
  }

  /** Validates and saves the row via API (add or update) */
  saveRow(row: any) {
    if (!row.workSubGroupId) {
      this.utilityService.showWarn(this.t('errorMessages.workSubGroupRequired', 'Please select a Work Sub Group.'));
      return;
    }
    if (!row.workItemId) {
      this.utilityService.showWarn(this.t('errorMessages.workItemRequired', 'Please select a Work Item.'));
      return;
    }
    if (!row.workItemDescription || !row.workItemDescription.trim()) {
      this.utilityService.showWarn(this.t('errorMessages.workItemDescriptionRequired', 'Please enter Work Item Description.'));
      return;
    }

    const payload = {
      maintenanceWorkGroupId: this.parentRow.id,
      workSubGroupId: row.workSubGroupId,
      workItemId: row.workItemId,
      workItemDescription: row.workItemDescription.trim(),
      skillId: row.skillId || null,
      labelId: row.labelId || null,
      timeTaken: row.timeTaken !== null && row.timeTaken !== undefined ? row.timeTaken : null
    };

    if (row.id) {
      this.mappingService.updateWorkItem(row.id, payload).subscribe({
        next: () => {
          row.editing = false;
          this.editingRow = null;
          this.loadWorkItems();
        }
      });
    } else {
      this.mappingService.addWorkItem(payload).subscribe({
        next: () => {
          row.editing = false;
          this.editingRow = null;
          this.loadWorkItems();
        }
      });
    }
  }

  cancelRow(row: any) {
    if (!row.id) {
      // New unsaved row — discard it
      this.workItems = this.workItems.filter(w => w !== row);
    } else {
      row.editing = false;
      this.loadWorkItems();
    }
    this.editingRow = null;
    this.cdr.markForCheck();
  }

  cancel() {
    this.router.navigate(['/masterData/fleet-maintenance/work-item-skill-mapping']);
  }

  confirmDeleteRow(row: any) {
    this.deleteTarget = row;
    this.showDeleteDialog = true;
    this.cdr.markForCheck();
  }

  handleDeleteConfirmed() {
    if (this.deleteTarget) {
      const row = this.deleteTarget;
      if (row.id) {
        this.mappingService.deleteWorkItem(row.id).subscribe({
          next: () => {
            this.showDeleteDialog = false;
            this.deleteTarget = null;
            this.loadWorkItems();
          },
          error: () => {
            this.showDeleteDialog = false;
            this.deleteTarget = null;
            this.cdr.markForCheck();
          }
        });
      } else {
        this.workItems = this.workItems.filter(w => w !== row);
        this.showDeleteDialog = false;
        this.deleteTarget = null;
        this.cdr.markForCheck();
      }
    }
  }

  handleDeleteCancelled() {
    this.showDeleteDialog = false;
    this.deleteTarget = null;
    this.cdr.markForCheck();
  }

  /** Helper to display skills as comma-separated labels — avoids arrow functions in templates */
  getSkillsLabel(row: any): string {
    const options: any[] = row._skillsOptions || [];
    const selected: any[] = row.skills || [];
    return options
      .filter((s: any) => selected.includes(s.id))
      .map((s: any) => s.codeValue)
      .join(', ');
  }
}