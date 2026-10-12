import {
  Component, Input, Output, EventEmitter, ChangeDetectionStrategy, ChangeDetectorRef, OnInit, OnChanges, SimpleChanges,
  signal, TemplateRef, ViewChild, AfterViewInit, DestroyRef
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule, FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { primeNgModules } from '@/importPrimeNg';
import { TranslationService } from '@/core/i18n/translation.service';
import { inject } from '@angular/core';
import { JobSheetFacadeService } from '../../job-sheet-facade.service';
import type { DropdownOption } from '../../job-sheet.interfaces';
import { UtilityService } from '@/layout/service/utility.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { LazyMultiselectDropdownComponent } from '@/shared/lazy-multiselect-dropdown/lazy-multiselect-dropdown.component';
import { DomSanitizer, SafeUrl, SafeResourceUrl } from '@angular/platform-browser';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { ApiClientService } from '@/core/api/api-client.service';
import { JobSheetFormStore } from '../../job-sheet-form.store';

@Component({
  selector: 'app-step2-complaints',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, primeNgModules, LazyDropdownComponent, LazyMultiselectDropdownComponent, SortableFilterTableComponent],
  templateUrl: './step2-complaints.component.html'
})
export class Step2ComplaintsComponent implements OnInit, OnChanges, AfterViewInit {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private facade = inject(JobSheetFacadeService);
  private cdr = inject(ChangeDetectorRef);
  private utilityService = inject(UtilityService);
  private fb = inject(FormBuilder);
  private sanitizer = inject(DomSanitizer);
  private destroyRef = inject(DestroyRef);
  private apiService = inject(ApiClientService);
  readonly store = inject(JobSheetFormStore);

  private safeUrlCache = new Map<string, SafeResourceUrl>();
  private pendingWorkGroupRequests = new Set<string>();
  private knownWorkItemLabels = new Map<string, string>();

  @Input({ required: true }) formArray!: FormArray;
  @Input() workGroupOptions: DropdownOption[] = [];
  @Input() isReadOnly = false;

  @Output() removeComplaint = new EventEmitter<number>();

  complaintForm!: FormGroup;
  showFormPanel = false;
  editingComplaintIndex: number | null = null;
  selectedWorkGroupData: any = null;
  selectedWorkItemData: any = null;

  // Audio Recording State
  mediaRecorder: MediaRecorder | null = null;
  audioChunks: Blob[] = [];
  isRecording = false;
  audioBlob: Blob | null = null;
  audioUrl: SafeUrl | null = null;
  isUploadingAudio = false;

  // File Preview State
  filePreviewVisible = false;
  currentPreviewFile: { name: string, url: string } | null = null;
  currentPreviewSafeUrl: SafeResourceUrl | null = null;

  // Endpoints
  workGroupEndpoint = 'itemWorkSubGroup/search-itemWorkSubGroup';
  workItemEndpoint = 'item/search-item';

  readonly workItemOptionsMap = signal<Map<string, DropdownOption[]>>(new Map());

  // Payloads
  workGroupPayload = {
    page: 1,
    limit: 25,
    // sortOrder: "asc",
    // sortBy: "itemWorkSubGroup.codeValue",
    select: {
      id: true,
      itemWorkGroupMasterId: true,
      itemWorkSubGroup: {
        select: {
          id: true,
          codeType: true,
          codeValue: true
        }
      }
    },
    filters: {
      itemWorkGroupMaster: {
        itemWorkGroup: {
          codeValue: 'Fleet Maintenance'
        }
      }
    }
  };

  get workItemPayload(): any {
    const wgId = this.complaintForm?.get('workGroupId')?.value;
    return {
      page: 1,
      limit: 100,
      select: {
        id: true,
        nameCode: true,
        itemName: true,
        itemCode: true
      },
      filters: {
        ...(wgId ? { workSubGroupId: { equals: wgId } } : {}),
        goodsService: {
          codeValue: 'Services'
        }
      }
    };
  }

  // Response transforms
  workGroupResponseTransform = (res: any) => {
    const data = res?.data?.data || [];
    return data.map((item: any) => ({
      label: item.itemWorkSubGroup?.codeValue || item.codeValue || 'Unknown Group',
      value: item.id
    }));
  };

  workItemResponseTransform = (res: any) => {
    const data = res?.data?.data || [];
    return data.map((item: any) => {
      const label = item.nameCode || item.itemName || item.itemCode || 'Unknown Item';
      if (item.id && label) {
        this.knownWorkItemLabels.set(String(item.id), label);
      }
      return {
        label: label,
        value: item.id
      };
    });
  };

  getRowWorkItemPayload(workGroupId: string | null): any {
    return {
      page: 1,
      limit: 100,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      select: {
        id: true,
        nameCode: true,
        itemName: true,
        itemCode: true
      },
      filters: {
        ...(workGroupId ? { workSubGroupId: { equals: workGroupId } } : {}),
        goodsService: {
          codeValue: 'Services'
        }
      }
    };
  }

  getWorkItemSelectedOptionsData(row: FormGroup): any[] {
    const ids: string[] = row.get('workItemIds')?.value || [];
    const mainId = row.get('workItemId')?.value;
    const mainName = row.get('workItemName')?.value;
    const list: any[] = [];
    if (mainId && mainName) {
      list.push({ label: mainName, value: mainId });
      this.knownWorkItemLabels.set(String(mainId), mainName);
    }
    ids.forEach(id => {
      if (id && !list.some(item => String(item.value) === String(id))) {
        const cachedName = this.knownWorkItemLabels.get(String(id));
        if (cachedName) {
          list.push({ label: cachedName, value: id });
        }
      }
    });
    return list;
  }

  onRowWorkItemMultiSelect(selectedOpts: any[], row: FormGroup): void {
    const selectedIds = (selectedOpts || []).map((o: any) => o?.value || o);
    const wgId = row.get('workGroupId')?.value;

    if (Array.isArray(selectedOpts)) {
      selectedOpts.forEach((o: any) => {
        if (o?.value && o?.label) {
          this.knownWorkItemLabels.set(String(o.value), o.label);
        }
      });
    }

    if (selectedIds.length > 0) {
      for (const itemVal of selectedIds) {
        const isDuplicate = this.formArray.controls.some(ctrl => {
          if (ctrl === row) return false;
          const otherWg = ctrl.get('workGroupId')?.value;
          const otherWi = ctrl.get('workItemId')?.value;
          return String(otherWg) === String(wgId) && String(otherWi) === String(itemVal);
        });
        if (isDuplicate) {
          const itemLabel = (Array.isArray(selectedOpts) ? selectedOpts.find((o: any) => String(o.value) === String(itemVal))?.label : null) || this.knownWorkItemLabels.get(String(itemVal)) || itemVal;
          this.utilityService.showWarn(
            this.t('errorMessages.duplicateWorkItemItem', `Work item "${itemLabel}" is already added in another row.`)
          );
          const filtered = selectedIds.filter(id => id !== itemVal);
          row.get('workItemIds')?.setValue(filtered);
          row.get('workItemId')?.setValue(filtered[0] || null);
          this.cdr.markForCheck();
          return;
        }
      }
    }

    const firstOpt = Array.isArray(selectedOpts) ? selectedOpts[0] : null;
    const firstId = firstOpt?.value || selectedIds[0] || null;
    const firstName = firstOpt?.label || (firstId ? this.knownWorkItemLabels.get(String(firstId)) : '');

    row.get('workItemId')?.setValue(firstId, { emitEvent: false });
    if (firstName) {
      row.get('workItemName')?.setValue(firstName, { emitEvent: false });
    }
    this.cdr.markForCheck();
  };

  // --- Sortable Filter Table ---
  readonly complaintsTableData = signal<any[]>([]);
  readonly editingRowKeys = signal<Set<string>>(new Set());

  @ViewChild('lineNoCol', { static: false }) lineNoCol!: TemplateRef<any>;
  @ViewChild('workGroupCol', { static: false }) workGroupCol!: TemplateRef<any>;
  @ViewChild('workItemCol', { static: false }) workItemCol!: TemplateRef<any>;
  @ViewChild('complaintCol', { static: false }) complaintCol!: TemplateRef<any>;
  @ViewChild('actionRemarksCol', { static: false }) actionRemarksCol!: TemplateRef<any>;
  @ViewChild('documentCol', { static: false }) documentCol!: TemplateRef<any>;
  @ViewChild('audioCol', { static: false }) audioCol!: TemplateRef<any>;
  @ViewChild('moveToWorkListCol', { static: false }) moveToWorkListCol!: TemplateRef<any>;

  complaintCellTemplates: { [key: string]: TemplateRef<any> } = {};

  readonly complaintTableColumns: SortableFilterColumn[] = [
    { key: 'lineNo', header: '#', sortable: false, filterable: false, minWidth: '3rem', align: 'center' },
    { key: 'complaint', header: this.t('label.complaint', 'Complaint') + ' *', minWidth: '16rem' },
    { key: 'workGroupName', header: this.t('label.workGroup', 'Work Group'), minWidth: '14rem' },
    { key: 'workItemName', header: this.t('label.workItem', 'Work Item'), minWidth: '14rem' },
    { key: 'actionRemarks', header: this.t('label.actionRemarks', 'Action / Remarks'), minWidth: '14rem' },
    { key: 'document', header: this.t('label.document', 'Document'), minWidth: '14rem', align: 'center', sortable: false, filterable: false },
    { key: 'audio', header: this.t('label.audio', 'Audio'), minWidth: '14rem', align: 'center', sortable: false, filterable: false },
    { key: 'moveToWorkList', header: this.t('label.moveToWorkList', 'Move to Work List'), minWidth: '8rem', align: 'center', sortable: false, filterable: false }
  ];

  ngAfterViewInit(): void {
    this.complaintCellTemplates = {
      lineNo: this.lineNoCol,
      workGroupName: this.workGroupCol,
      workItemName: this.workItemCol,
      complaint: this.complaintCol,
      actionRemarks: this.actionRemarksCol,
      document: this.documentCol,
      audio: this.audioCol,
      moveToWorkList: this.moveToWorkListCol
    };
    this.cdr.markForCheck();
  }

  ngOnInit(): void {
    this.initComplaintForm();
    this.initFormArraySubscriptions();
    this._refreshComplaintsTableData();

    // Subscribe to form array changes to keep signal in sync
    this.formArray.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.initFormArraySubscriptions();
        this._refreshComplaintsTableData();
        this.cdr.markForCheck();
      });
  }

  private _refreshComplaintsTableData(): void {
    this.complaintsTableData.set([...this.formArray.controls]);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['formArray'] && !changes['formArray'].firstChange) {
      this.initFormArraySubscriptions();
      this._refreshComplaintsTableData();
    }
  }

  private initFormArraySubscriptions(): void {
    this.formArray.controls.forEach((ctrl, idx) => {
      const group = ctrl as FormGroup;
      this.onRowMoveToWorkListChange(group);
      this.syncRowControlDisabledState(group, idx);
    });
  }

  syncRowControlDisabledState(row: FormGroup, origIdx: number): void {
    const editing = this.isRowEditing(origIdx, row);
    const moveToWorkListCtrl = row.get('moveToWorkList');
    if (!moveToWorkListCtrl) return;

    if (this.isReadOnly || !editing) {
      if (moveToWorkListCtrl.enabled) {
        moveToWorkListCtrl.disable({ emitEvent: false });
      }
    } else {
      if (moveToWorkListCtrl.disabled) {
        moveToWorkListCtrl.enable({ emitEvent: false });
      }
    }
  }

  loadWorkItemOptions(workGroupId: string | null): void {
    if (!workGroupId) return;
    const currentMap = this.workItemOptionsMap();
    if (currentMap.has(workGroupId) || this.pendingWorkGroupRequests.has(workGroupId)) return;

    this.pendingWorkGroupRequests.add(workGroupId);

    const payload = {
      page: 1,
      limit: 100,
      sortBy: 'nameCode',
      sortOrder: 'asc',
      select: {
        id: true,
        nameCode: true,
        itemName: true,
        itemCode: true
      },
      filters: {
        workSubGroupId: { equals: workGroupId },
        goodsService: {
          codeValue: 'Services'
        }
      }
    };

    this.apiService.post<any>('item/search-item', payload).subscribe({
      next: (res) => {
        this.pendingWorkGroupRequests.delete(workGroupId);
        const data = res?.data?.data || [];
        const options: DropdownOption[] = data.map((item: any) => ({
          label: item.nameCode || item.itemName || item.itemCode || 'Unknown Item',
          value: item.id
        }));
        const newMap = new Map(this.workItemOptionsMap());
        newMap.set(workGroupId, options);
        this.workItemOptionsMap.set(newMap);
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.pendingWorkGroupRequests.delete(workGroupId);
        console.error('Failed to load work items for group', workGroupId, err);
        const newMap = new Map(this.workItemOptionsMap());
        newMap.set(workGroupId, []);
        this.workItemOptionsMap.set(newMap);
        this.cdr.markForCheck();
      }
    });
  }

  getWorkItemOptions(workGroupId: string | null): DropdownOption[] {
    if (!workGroupId) return [];
    return this.workItemOptionsMap().get(workGroupId) || [];
  }

  getRowKey(row: FormGroup | any, origIdx: number): string {
    const uid = row?.get ? row.get('uniqueId')?.value : null;
    if (uid) return String(uid);
    const id = row?.get ? row.get('id')?.value : null;
    if (id) return `id_${id}`;
    return `row_${origIdx}`;
  }

  isRowEditing(origIdx: number, row?: FormGroup): boolean {
    if (this.isReadOnly) return false;
    const targetRow = row || (this.formArray.at(origIdx) as FormGroup);
    if (!targetRow) return false;
    const key = this.getRowKey(targetRow, origIdx);
    return this.editingRowKeys().has(key);
  }

  editRow(origIdx: number, row?: FormGroup): void {
    if (this.isReadOnly) return;
    const targetRow = row || (this.formArray.at(origIdx) as FormGroup);
    if (!targetRow) return;

    const wgId = targetRow.get('workGroupId')?.value;
    if (wgId) {
      this.loadWorkItemOptions(wgId);
    }

    const wiId = targetRow.get('workItemId')?.value;
    if (!targetRow.contains('workItemIds')) {
      targetRow.addControl('workItemIds', this.fb.control(wiId ? [wiId] : []));
    } else {
      const currentIds: string[] = targetRow.get('workItemIds')?.value || [];
      if (currentIds.length === 0 && wiId) {
        targetRow.get('workItemIds')?.setValue([wiId]);
      }
    }

    const key = this.getRowKey(targetRow, origIdx);
    const next = new Set(this.editingRowKeys());
    next.add(key);
    this.editingRowKeys.set(next);

    if (targetRow.get('moveToWorkList')?.disabled) {
      targetRow.get('moveToWorkList')?.enable({ emitEvent: false });
    }

    this.cdr.markForCheck();
  }

  saveRow(origIdx: number, row?: FormGroup): void {
    const targetRow = row || (this.formArray.at(origIdx) as FormGroup);
    if (!targetRow) return;

    // Sync primary workItemId from multi-select workItemIds if available before validation
    const currentWorkItemIds: string[] = targetRow.get('workItemIds')?.value || [];
    if (currentWorkItemIds.length > 0) {
      targetRow.get('workItemId')?.setValue(currentWorkItemIds[0], { emitEvent: false });
    }

    targetRow.markAllAsTouched();
    if (targetRow.invalid) {
      this.utilityService.showWarn(this.t('errorMessages.fillRequiredFields', 'Please fill all required fields before saving.'));
      this.cdr.markForCheck();
      return;
    }

    const workGroupId = targetRow.get('workGroupId')?.value || null;
    const workGroupName = targetRow.get('workGroupName')?.value || '';
    let selectedIds: string[] = targetRow.get('workItemIds')?.value || [];

    if (selectedIds.length === 0 && targetRow.get('workItemId')?.value) {
      selectedIds = [targetRow.get('workItemId')?.value];
    }

    if (selectedIds.length === 0 && targetRow.get('moveToWorkList')?.value) {
      this.utilityService.showWarn(this.t('errorMessages.workItemRequired', 'Work Item is required'));
      this.cdr.markForCheck();
      return;
    }

    const options = this.getWorkItemOptions(workGroupId);
    const getItemName = (id: string): string => {
      if (this.knownWorkItemLabels.has(String(id))) {
        return this.knownWorkItemLabels.get(String(id))!;
      }
      const found = options.find(o => String(o.value) === String(id));
      if (found) return found.label;
      if (id === targetRow.get('workItemId')?.value && targetRow.get('workItemName')?.value) {
        return targetRow.get('workItemName')?.value;
      }
      return id;
    };

    const isDuplicateInArray = (wiId: string): boolean => {
      return this.formArray.controls.some(ctrl => {
        if (ctrl === targetRow) return false;
        const wg = ctrl.get('workGroupId')?.value;
        const wi = ctrl.get('workItemId')?.value;
        return String(wg) === String(workGroupId) && String(wi) === String(wiId);
      });
    };

    let skippedDuplicatesCount = 0;
    const validSelectedIds: string[] = [];

    for (const itemVal of selectedIds) {
      if (isDuplicateInArray(itemVal)) {
        skippedDuplicatesCount++;
      } else {
        validSelectedIds.push(itemVal);
      }
    }

    if (skippedDuplicatesCount > 0) {
      this.utilityService.showWarn(
        this.t('errorMessages.duplicateWorkItemsSkipped', `${skippedDuplicatesCount} duplicate work item(s) skipped because they already exist in complaints.`)
      );
    }

    if (validSelectedIds.length === 0 && selectedIds.length > 0) {
      this.utilityService.showWarn(this.t('errorMessages.duplicateWorkItem', 'Selected work item(s) already exist in complaints.'));
      this.cdr.markForCheck();
      return;
    }

    if (validSelectedIds.length > 0) {
      const firstItemId = validSelectedIds[0];
      const firstItemName = getItemName(firstItemId);
      targetRow.patchValue({
        workItemId: firstItemId,
        workItemName: firstItemName,
        workItemIds: [firstItemId]
      });

      const remainingItemIds = validSelectedIds.slice(1);
      for (const itemId of remainingItemIds) {
        const itemName = getItemName(itemId);
        const uniqueId = Date.now().toString(36) + Math.random().toString(36).substring(2);
        const newGroup = this.fb.group({
          id: [null as string | null],
          lineNo: [this.formArray.length + 1],
          complaintDate: [targetRow.get('complaintDate')?.value || new Date(), Validators.required],
          workGroupId: [workGroupId],
          workGroupName: [workGroupName],
          workItemId: [itemId, targetRow.get('moveToWorkList')?.value ? Validators.required : null],
          workItemIds: [[itemId], targetRow.get('moveToWorkList')?.value ? Validators.required : null],
          workItemName: [itemName],
          moveToWorkList: [targetRow.get('moveToWorkList')?.value || false],
          complaint: [targetRow.get('complaint')?.value || '', Validators.required],
          actionRemarks: [targetRow.get('actionRemarks')?.value || ''],
          uniqueId: [uniqueId],
          documentUrl: [targetRow.get('documentUrl')?.value || null],
          documentBlob: [targetRow.get('documentBlob')?.value || null],
          documentFileName: [targetRow.get('documentFileName')?.value || null],
          audioUrl: [targetRow.get('audioUrl')?.value || null],
          audioBlob: [targetRow.get('audioBlob')?.value || null]
        });

        this.onRowMoveToWorkListChange(newGroup);
        newGroup.get('moveToWorkList')?.disable({ emitEvent: false });
        this.formArray.push(newGroup);
      }
    }

    if (targetRow.get('moveToWorkList')?.enabled) {
      targetRow.get('moveToWorkList')?.disable({ emitEvent: false });
    }

    const key = this.getRowKey(targetRow, origIdx);
    const next = new Set(this.editingRowKeys());
    next.delete(key);
    this.editingRowKeys.set(next);
    this._refreshComplaintsTableData();
    this.cdr.markForCheck();
  }

  removeRow(origIdx: number): void {
    const targetRow = this.formArray.at(origIdx) as FormGroup;
    if (targetRow) {
      const key = this.getRowKey(targetRow, origIdx);
      const next = new Set(this.editingRowKeys());
      next.delete(key);
      this.editingRowKeys.set(next);
    }
    this.removeComplaint.emit(origIdx);
    this._refreshComplaintsTableData();
    this.cdr.markForCheck();
  }

  initComplaintForm(complaint?: any): void {
    let parsedDate = new Date();
    if (complaint?.complaintDate) {
      const dateStr = typeof complaint.complaintDate === 'string'
        ? complaint.complaintDate.replace(' ', 'T')
        : complaint.complaintDate;
      parsedDate = new Date(dateStr);
    }

    const workGroupId = complaint?.workGroupId || null;
    const workGroupName = complaint?.workGroupName || complaint?.workGroup?.itemWorkSubGroup?.codeValue || complaint?.workGroup?.description || '';
    const workItemId = complaint?.workItemId || complaint?.workItem?.id || null;
    const workItemIds = complaint?.workItemIds || (workItemId ? [workItemId] : []);
    const workItemName = complaint?.workItemName || complaint?.workItem?.nameCode || complaint?.workItem?.itemName || '';

    this.selectedWorkGroupData = workGroupId ? { label: workGroupName, value: workGroupId } : null;
    this.selectedWorkItemData = workItemId ? { label: workItemName, value: workItemId } : null;

    const moveToWorkList = complaint?.moveToWorkList ?? false;

    this.complaintForm = this.fb.group({
      id: [complaint?.id || null],
      lineNo: [complaint?.lineNo || null],
      complaintDate: [parsedDate, Validators.required],
      workGroupId: [workGroupId, moveToWorkList ? Validators.required : null],
      workGroupName: [workGroupName],
      workItemId: [{ value: workItemId, disabled: !workGroupId }, moveToWorkList ? Validators.required : null],
      workItemIds: [{ value: workItemIds, disabled: !workGroupId }, moveToWorkList ? Validators.required : null],
      workItemName: [workItemName],
      moveToWorkList: [moveToWorkList],
      complaint: [complaint?.complaint || '', Validators.required],
      actionRemarks: [complaint?.actionRemarks || ''],
      uniqueId: [complaint?.uniqueId || null],
      documentUrl: [complaint?.documentUrl || null],
      documentBlob: [complaint?.documentBlob || null],
      documentFileName: [complaint?.documentFileName || null],
      audioUrl: [complaint?.audioUrl || null],
      audioBlob: [complaint?.audioBlob || null]
    });

    if (complaint?.audioUrl) {
      this.audioUrl = this.getSafeUrl(complaint.audioUrl);
    } else {
      this.audioUrl = null;
    }
    this.audioBlob = null;
    this.isRecording = false;

    if (workGroupId) {
      this.loadWorkItemOptions(workGroupId);
    }
  }

  openAddComplaint(): void {
    this.addManualComplaint();
  }

  openEditComplaint(index: number): void {
    this.editRow(index);
  }

  closeFormPanel(): void {
    this.showFormPanel = false;
    this.editingComplaintIndex = null;
    this.stopRecording(false);
    this.deleteRecording();
    this.cdr.markForCheck();
  }

  saveComplaint(): void {
    // Inline editing saves in-place
  }

  // --- Inline Form Handlers ---

  addManualComplaint(): void {
    if (this.isReadOnly) return;

    if (this.formArray.invalid) {
      this.utilityService.showWarn(this.t('errorMessages.fillRequiredFields', 'Please complete existing complaints before adding a new one.'));
      this.formArray.markAllAsTouched();
      this.cdr.markForCheck();
      return;
    }

    const uniqueId = Date.now().toString(36) + Math.random().toString(36).substring(2);
    const group = this.fb.group({
      id: [null as string | null],
      lineNo: [1],
      complaintDate: [new Date(), Validators.required],
      workGroupId: [null as string | null],
      workGroupName: [''],
      workItemId: [null as string | null],
      workItemIds: [[] as string[]],
      workItemName: [''],
      moveToWorkList: [false],
      complaint: ['', Validators.required],
      actionRemarks: [''],
      uniqueId: [uniqueId],
      documentUrl: [null as string | null],
      documentBlob: [null as Blob | null],
      documentFileName: [null as string | null],
      audioUrl: [null as string | null],
      audioBlob: [null as Blob | null],
      audioUniqueId: [null as string | null],
      documentUniqueId: [null as string | null]
    });

    this.formArray.insert(0, group);

    this.formArray.controls.forEach((ctrl, idx) => {
      ctrl.get('lineNo')?.setValue(idx + 1, { emitEvent: false });
    });

    const key = this.getRowKey(group, 0);
    const next = new Set(this.editingRowKeys());
    next.add(key);
    this.editingRowKeys.set(next);

    this._refreshComplaintsTableData();
    this.cdr.markForCheck();
  }

  onRowWorkGroupChange(option: any, row: FormGroup): void {
    const wgId = option?.value || null;
    row.patchValue({
      workGroupName: option ? option.label : '',
      workItemId: null,
      workItemName: ''
    });
    if (row.contains('workItemIds')) {
      row.get('workItemIds')?.setValue([]);
    } else {
      row.addControl('workItemIds', this.fb.control([]));
    }
    if (wgId) {
      this.loadWorkItemOptions(wgId);
    }
    this.cdr.markForCheck();
  }

  onRowWorkItemMultiChange(event: any, row: FormGroup): void {
    const selectedIds: string[] = event?.value || row.get('workItemIds')?.value || [];
    const wgId = row.get('workGroupId')?.value;
    if (selectedIds.length > 0) {
      for (const itemVal of selectedIds) {
        const isDuplicate = this.formArray.controls.some(ctrl => {
          if (ctrl === row) return false;
          const otherWg = ctrl.get('workGroupId')?.value;
          const otherWi = ctrl.get('workItemId')?.value;
          return String(otherWg) === String(wgId) && String(otherWi) === String(itemVal);
        });
        if (isDuplicate) {
          const options = this.getWorkItemOptions(wgId);
          const itemLabel = options.find(o => String(o.value) === String(itemVal))?.label || itemVal;
          this.utilityService.showWarn(
            this.t('errorMessages.duplicateWorkItemItem', `Work item "${itemLabel}" is already added in another row.`)
          );
          const filtered = selectedIds.filter(id => id !== itemVal);
          row.get('workItemIds')?.setValue(filtered);
          row.get('workItemId')?.setValue(filtered[0] || null);
          this.cdr.markForCheck();
          return;
        }
      }
    }
    const firstId = selectedIds[0] || null;
    row.get('workItemId')?.setValue(firstId, { emitEvent: false });
    if (firstId && wgId) {
      const options = this.getWorkItemOptions(wgId);
      const foundOpt = options.find(o => String(o.value) === String(firstId));
      if (foundOpt) {
        row.get('workItemName')?.setValue(foundOpt.label, { emitEvent: false });
      }
    }
    if (row.get('moveToWorkList')?.value === true) {
      this.store.syncDriverComplaintsToWorkList();
    }
    this.cdr.markForCheck();
  }

  onRowWorkItemChange(option: any, row: FormGroup): void {
    const workItemId = option?.value;
    if (workItemId) {
      const isDuplicate = this.formArray.controls.some((ctrl) => {
        return ctrl !== row && ctrl.get('workItemId')?.value === workItemId;
      });
      if (isDuplicate) {
        this.utilityService.showWarn(this.t('errorMessages.duplicateWorkItem', 'This work item is already selected.'));
        row.get('workItemId')?.setValue(null);
        row.get('workItemName')?.setValue('');
        this.cdr.markForCheck();
        return;
      }
      row.get('workItemName')?.setValue(option ? option.label : '');
    } else {
      row.get('workItemName')?.setValue('');
    }
    if (row.get('moveToWorkList')?.value === true) {
      this.store.syncDriverComplaintsToWorkList();
    }
    this.cdr.markForCheck();
  }

  onRowMoveToWorkListChange(row: FormGroup): void {
    const checked = row.get('moveToWorkList')?.value || false;
    const wgCtrl = row.get('workGroupId');
    const wiCtrl = row.get('workItemId');
    const wisCtrl = row.get('workItemIds');

    // Sync workItemId from workItemIds if available
    const currentWis: string[] = wisCtrl?.value || [];
    if (currentWis.length > 0 && !wiCtrl?.value) {
      wiCtrl?.setValue(currentWis[0], { emitEvent: false });
    }

    if (checked) {
      wgCtrl?.setValidators([Validators.required]);
      wisCtrl?.setValidators([Validators.required]);
    } else {
      wgCtrl?.clearValidators();
      wiCtrl?.clearValidators();
      wisCtrl?.clearValidators();
    }

    wgCtrl?.updateValueAndValidity({ emitEvent: false });
    wiCtrl?.updateValueAndValidity({ emitEvent: false });
    wisCtrl?.updateValueAndValidity({ emitEvent: false });

    this.store.syncDriverComplaintsToWorkList();
    this.cdr.markForCheck();
  }

  // --- Inline Row-level Audio Recording Logic ---
  recordingRowIndex: number | null = null;
  recordingRow: FormGroup | null = null;

  async startRecordingForRow(row: FormGroup, index?: number): Promise<void> {
    try {
      if (this.isRecording) {
        this.stopRecordingForRow(row);
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.mediaRecorder = new MediaRecorder(stream);
      this.audioChunks = [];

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          this.audioChunks.push(event.data);
        }
      };

      this.mediaRecorder.onstop = () => {
        const targetRow = this.recordingRow || row;
        if (targetRow && this.audioChunks.length > 0) {
          const blob = new Blob(this.audioChunks, { type: 'audio/webm' });
          const objUrl = URL.createObjectURL(blob);
          let uniqueId = targetRow.get('uniqueId')?.value;
          if (!uniqueId) {
            uniqueId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
          }
          if (!targetRow.contains('uniqueId')) {
            targetRow.addControl('uniqueId', this.fb.control(uniqueId));
          } else {
            targetRow.get('uniqueId')?.setValue(uniqueId, { emitEvent: false });
          }
          if (!targetRow.contains('audioUrl')) {
            targetRow.addControl('audioUrl', this.fb.control(objUrl));
          } else {
            targetRow.get('audioUrl')?.setValue(objUrl, { emitEvent: false });
          }
          if (!targetRow.contains('audioBlob')) {
            targetRow.addControl('audioBlob', this.fb.control(blob));
          } else {
            targetRow.get('audioBlob')?.setValue(blob, { emitEvent: false });
          }
          targetRow.updateValueAndValidity();
        }
        this.isRecording = false;
        this.recordingRow = null;
        this.recordingRowIndex = null;
        // Stop all tracks
        stream.getTracks().forEach(track => track.stop());
        this._refreshComplaintsTableData();
        this.cdr.markForCheck();
      };

      this.mediaRecorder.start(100);
      this.isRecording = true;
      this.recordingRowIndex = index ?? null;
      this.recordingRow = row;
      this.cdr.markForCheck();
    } catch (err) {
      console.error('Error accessing microphone', err);
      this.utilityService.showError('Microphone access denied or unavailable.');
    }
  }

  stopRecordingForRow(row: FormGroup): void {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
  }

  deleteRecordingForRow(row: FormGroup): void {
    row.patchValue({
      audioUrl: null,
      audioBlob: null
    });
    this._refreshComplaintsTableData();
    this.cdr.markForCheck();
  }

  getWorkGroupName(workGroupId: string, workGroupName: string): string {
    if (workGroupName) return workGroupName;
    if (!workGroupId) return '—';
    const opt = this.workGroupOptions.find(o => String(o.value) === String(workGroupId));
    return opt ? opt.label : workGroupId;
  }

  getWorkItemName(workItemId: string, workItemName: string): string {
    if (workItemName) return workItemName;
    if (!workItemId) return '—';
    return workItemId;
  }

  // --- Document Attachment Logic ---
  onFileSelected(event: Event, row: FormGroup): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      const file = input.files[0];
      const objUrl = URL.createObjectURL(file);
      row.patchValue({
        documentUrl: objUrl,
        documentBlob: file,
        documentFileName: file.name
      });
      input.value = ''; // Reset the input to allow selecting the same file again
      this._refreshComplaintsTableData();
      this.cdr.markForCheck();
    }
  }

  deleteDocumentForRow(row: FormGroup): void {
    row.patchValue({
      documentUrl: null,
      documentBlob: null,
      documentFileName: null
    });
    this._refreshComplaintsTableData();
    this.cdr.markForCheck();
  }

  // --- Audio Recording Logic (Backup) ---
  async startRecording(): Promise<void> {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.mediaRecorder = new MediaRecorder(stream);
      this.audioChunks = [];

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          this.audioChunks.push(event.data);
        }
      };

      this.mediaRecorder.onstop = () => {
        this.audioBlob = new Blob(this.audioChunks, { type: 'audio/webm' });
        const objUrl = URL.createObjectURL(this.audioBlob);
        this.audioUrl = this.sanitizer.bypassSecurityTrustResourceUrl(objUrl);
        this.isRecording = false;

        // Stop all tracks
        stream.getTracks().forEach(track => track.stop());
        this.cdr.markForCheck();
      };

      this.mediaRecorder.start();
      this.isRecording = true;
      this.cdr.markForCheck();
    } catch (err) {
      console.error('Error accessing microphone', err);
      this.utilityService.showError('Microphone access denied or unavailable.');
    }
  }

  stopRecording(save: boolean = true): void {
    if (this.mediaRecorder && this.isRecording) {
      if (!save) {
        this.audioChunks = [];
      }
      this.mediaRecorder.stop();
    }
  }

  deleteRecording(): void {
    this.audioBlob = null;
    this.audioUrl = null;
    this.audioChunks = [];
    if (this.complaintForm) {
      this.complaintForm.get('audioUrl')?.setValue(null);
    }
    this.cdr.markForCheck();
  }

  getSafeUrl(url: string): SafeResourceUrl {
    if (!url) {
      return this.sanitizer.bypassSecurityTrustResourceUrl('');
    }
    if (!this.safeUrlCache.has(url)) {
      this.safeUrlCache.set(url, this.sanitizer.bypassSecurityTrustResourceUrl(url));
    }
    return this.safeUrlCache.get(url)!;
  }

  getAudioUrl(url: string): SafeResourceUrl | null {
    return url ? this.getSafeUrl(url) : null;
  }

  getDocumentUrl(url: string): SafeResourceUrl | null {
    return url ? this.getSafeUrl(url) : null;
  }

  // --- Document Preview Logic ---
  previewDocument(row: FormGroup): void {
    const url = row.get('documentUrl')?.value;
    const fileName = row.get('documentFileName')?.value || 'Document';
    if (!url) return;
    this.currentPreviewFile = { name: fileName, url: url };

    if (this.isPdfFile(fileName, url)) {
      this.currentPreviewSafeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(url);
    } else {
      this.currentPreviewSafeUrl = null;
    }
    this.filePreviewVisible = true;
    this.cdr.markForCheck();
  }

  closeFilePreview(): void {
    this.filePreviewVisible = false;
    this.currentPreviewFile = null;
    this.currentPreviewSafeUrl = null;
    this.cdr.markForCheck();
  }

  isImageFile(fileName: string, url?: string): boolean {
    let ext = fileName.split('.').pop()?.toLowerCase();
    if (!ext || ext === fileName.toLowerCase()) {
      if (url) {
        ext = url.split('?')[0].split('.').pop()?.toLowerCase();
      }
    }
    return ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(ext || '');
  }

  isPdfFile(fileName: string, url?: string): boolean {
    let ext = fileName.split('.').pop()?.toLowerCase();
    if (!ext || ext === fileName.toLowerCase()) {
      if (url) {
        ext = url.split('?')[0].split('.').pop()?.toLowerCase();
      }
    }
    return ext === 'pdf';
  }

  downloadDocument(url: string): void {
    if (url) {
      window.open(url, '_blank');
    }
  }

}
