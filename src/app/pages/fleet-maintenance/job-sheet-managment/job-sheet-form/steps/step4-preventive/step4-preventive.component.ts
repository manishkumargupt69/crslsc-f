import {
  Component, Input, Output, EventEmitter, ChangeDetectionStrategy, ChangeDetectorRef, OnInit, OnChanges, SimpleChanges,
  signal, TemplateRef, ViewChild, AfterViewInit, DestroyRef
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule, FormArray, FormGroup, FormBuilder, Validators } from '@angular/forms';
import { primeNgModules } from '@/importPrimeNg';
import { TranslationService } from '@/core/i18n/translation.service';
import { inject } from '@angular/core';
import { JobSheetFacadeService } from '../../job-sheet-facade.service';
import type { DropdownOption } from '../../job-sheet.interfaces';
import { JobSheetFormStore } from '../../job-sheet-form.store';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { DomSanitizer, SafeUrl, SafeResourceUrl } from '@angular/platform-browser';
import { UtilityService } from '@/layout/service/utility.service';

@Component({
  selector: 'app-step4-preventive',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, primeNgModules, LazyDropdownComponent, SortableFilterTableComponent],
  templateUrl: './step4-preventive.component.html',
  styles: [`
    .pm-table-filter-bar {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      margin-bottom: 0.5rem;
    }
    .pm-search-wrap {
      position: relative;
      width: clamp(11rem, 24vw, 14rem);
      min-width: 9rem;
    }
    .pm-search-input {
      width: 100%;
      height: 2rem;
      font-size: 13px;
      border-radius: 6px;
      padding-right: 2rem;
    }
    .pm-search-icon {
      position: absolute;
      right: 0.65rem;
      top: 50%;
      transform: translateY(-50%);
      color: #94a3b8;
      font-size: 12px;
      pointer-events: none;
    }
    .pm-filter-clear-btn {
      height: 2rem;
      width: 2rem;
      padding: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }
  `]
})

export class Step4PreventiveComponent implements OnInit, OnChanges, AfterViewInit {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  readonly store = inject(JobSheetFormStore);
  private fb = inject(FormBuilder);
  private facade = inject(JobSheetFacadeService);
  private cdr = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);
  private sanitizer = inject(DomSanitizer);
  private utilityService = inject(UtilityService);

  private safeUrlCache = new Map<string, SafeResourceUrl>();

  // --- Audio Recording Logic ---
  isRecording = false;
  audioUrl: SafeResourceUrl | null = null;
  audioBlob: Blob | null = null;
  private audioChunks: Blob[] = [];
  mediaRecorder: MediaRecorder | null = null;

  /** Snapshot of formArray.controls as a new array reference.
   * Refreshed on every FormArray mutation so SortableFilterTableComponent
   * sees a changed input reference and rebuilds its internal signal. */
  readonly pmTableData = signal<any[]>([]);

  /** Items shown in the "already covered" info dialog */
  showDuplicatesDialog = false;
  duplicateComplaintItems = signal<{ workItemName: string; workGroupName: string; coveredBy: 'preventive' | 'workList' }[]>([]);
  private duplicateModalTimeout: any = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.duplicateModalTimeout) {
        clearTimeout(this.duplicateModalTimeout);
      }
    });
  }

  @ViewChild('lineNoCol', { static: false }) lineNoCol!: TemplateRef<any>;
  @ViewChild('workGroupCol', { static: false }) workGroupCol!: TemplateRef<any>;
  @ViewChild('workItemCol', { static: false }) workItemCol!: TemplateRef<any>;
  @ViewChild('overdueKmCol', { static: false }) overdueKmCol!: TemplateRef<any>;
  @ViewChild('overdueDaysCol', { static: false }) overdueDaysCol!: TemplateRef<any>;
  @ViewChild('isPreventiveCol', { static: false }) isPreventiveCol!: TemplateRef<any>;
  @ViewChild('mandatoryCol', { static: false }) mandatoryCol!: TemplateRef<any>;
  @ViewChild('mechanicsCol', { static: false }) mechanicsCol!: TemplateRef<any>;
  @ViewChild('remarksCol', { static: false }) remarksCol!: TemplateRef<any>;
  @ViewChild('workStatusCol', { static: false }) workStatusCol!: TemplateRef<any>;
  @ViewChild('audioCol', { static: false }) audioCol!: TemplateRef<any>;

  pmCellTemplates: { [key: string]: TemplateRef<any> } = {};

  readonly pmTableColumns: SortableFilterColumn[] = [
    { key: 'lineNo', header: '#', sortable: false, filterable: false, minWidth: '3rem', align: 'center' },
    { key: 'workGroupName', header: this.t('label.workGroup', 'Work Group'), minWidth: '14rem' },
    { key: 'workItemName', header: this.t('label.workItem', 'Work Item'), minWidth: '14rem' },
    { key: 'overdueKm', header: this.t('label.overdueKm', 'Overdue KM'), minWidth: '9rem', align: 'center' },
    { key: 'overdueDays', header: this.t('label.overdueDays', 'Overdue Days'), minWidth: '9rem', align: 'center' },
    { key: 'isPreventive', header: this.t('label.isPreventive', 'Is Preventive'), minWidth: '8rem', align: 'center' },
    { key: 'workStatus', header: this.t('label.workStatus', 'Work Status'), minWidth: '10rem', align: 'center' },
    { key: 'remarks', header: this.t('label.remarks', 'Remarks'), minWidth: '14rem' },
    { key: 'mechanics', header: this.t('label.mechanics', 'Mechanics'), minWidth: '12rem', align: 'center', sortable: false, filterable: false },
    { key: 'mandatory', header: this.t('label.mandatory', 'Mandatory'), minWidth: '6rem', align: 'center', getValue: (row) => (row?.get?.('mandatory')?.value === true || row?.mandatory === true) ? 'Yes' : 'No' },
    { key: 'audio', header: this.t('label.audio', 'Audio'), minWidth: '14rem', align: 'center', sortable: false, filterable: false }
  ];


  ngAfterViewInit(): void {
    this.pmCellTemplates = {
      lineNo: this.lineNoCol,
      workGroupName: this.workGroupCol,
      workItemName: this.workItemCol,
      overdueKm: this.overdueKmCol,
      overdueDays: this.overdueDaysCol,
      isPreventive: this.isPreventiveCol,
      mandatory: this.mandatoryCol,
      mechanics: this.mechanicsCol,
      remarks: this.remarksCol,
      workStatus: this.workStatusCol,
      audio: this.audioCol
    };
    this.cdr.markForCheck();
  }

  @Input({ required: true }) formArray!: FormArray;
  @Input({ required: true }) pmForm!: FormGroup;
  @Input() driverComplaints!: FormArray;
  workItemOptions: DropdownOption[] = [];
  @Input() workGroupOptions: DropdownOption[] = [];
  @Input() filteredDialogWorkItemOptions: DropdownOption[] = [];
  @Input() pmLoading = false;
  @Input() pmScheduleLoaded = false;
  @Input() showPmFormPanel = false;
  @Input() editingPmIndex: number | null = null;
  @Input() isReadOnly = false;

  @Output() openAddPmDialog = new EventEmitter<void>();
  @Output() openEditPmDialog = new EventEmitter<number>();
  @Output() closePmDialog = new EventEmitter<void>();
  @Output() savePmDialog = new EventEmitter<void>();
  @Output() workGroupChange = new EventEmitter<boolean>();
  @Output() refetchPreventive = new EventEmitter<void>();
  @Output() workItemFilter = new EventEmitter<any>();
  @Output() removePmItem = new EventEmitter<FormGroup | number>();

  // Remove Reason Dialog State
  showRemoveReasonDialog = false;
  pendingRemoveRow: FormGroup | null = null;
  removalReason = '';
  removalReasonSubmitted = false;

  // Warning Dialog State for Driver Complaint Work Items
  showComplaintDeleteWarningDialog = false;
  pendingComplaintRemoveRow: FormGroup | null = null;

  isFromDriverComplaint(row: FormGroup): boolean {
    if (!row) return false;
    if (row.get('isDriverComplaint')?.value === true) {
      return true;
    }
    const remarks = (row.get('remarks')?.value || '').toString().trim().toLowerCase();
    if (remarks === 'from driver complaint' || remarks.includes('driver complaint')) {
      return true;
    }
    const workItemId = row.get('workItemId')?.value;
    const uniqueId = row.get('uniqueId')?.value;
    const complaintId = row.get('complaintId')?.value;

    if (this.driverComplaints?.controls?.length) {
      return this.driverComplaints.controls.some(c => {
        const cUniqueId = c.get('uniqueId')?.value;
        if (uniqueId && cUniqueId && uniqueId === cUniqueId) return true;
        const cId = c.get('id')?.value;
        if (complaintId && cId && complaintId === cId) return true;
        if (workItemId) {
          const cWi = c.get('workItemId')?.value;
          const cWis = c.get('workItemIds')?.value;
          const matchesWi = (cWi && String(cWi) === String(workItemId)) ||
            (Array.isArray(cWis) && cWis.some((id: any) => String(id) === String(workItemId)));
          return matchesWi && c.get('moveToWorkList')?.value === true;
        }
        return false;
      });
    }
    return false;
  }

  findMatchingComplaint(row: FormGroup): FormGroup | undefined {
    if (!this.driverComplaints?.controls?.length) return undefined;

    const pmUniqueId = row.get('uniqueId')?.value;
    const pmComplaintId = row.get('complaintId')?.value;
    const pmWorkItemId = row.get('workItemId')?.value;
    const pmWorkGroupId = row.get('workGroupId')?.value;

    if (pmUniqueId) {
      const matchByUnique = this.driverComplaints.controls.find(
        c => c.get('uniqueId')?.value && c.get('uniqueId')?.value === pmUniqueId
      );
      if (matchByUnique) return matchByUnique as FormGroup;
    }

    if (pmComplaintId) {
      const matchById = this.driverComplaints.controls.find(
        c => c.get('id')?.value && c.get('id')?.value === pmComplaintId
      );
      if (matchById) return matchById as FormGroup;
    }

    if (pmWorkItemId) {
      const matches = this.driverComplaints.controls.filter(c => {
        const wi = c.get('workItemId')?.value;
        const wis = c.get('workItemIds')?.value;
        return (wi && String(wi) === String(pmWorkItemId)) ||
          (Array.isArray(wis) && wis.some((id: any) => String(id) === String(pmWorkItemId)));
      }) as FormGroup[];

      if (matches.length === 1) return matches[0];
      if (matches.length > 1) {
        const active = matches.filter(c => c.get('moveToWorkList')?.value === true);
        if (active.length === 1) return active[0];
        if (pmWorkGroupId) {
          const groupMatch = (active.length ? active : matches).find(
            c => String(c.get('workGroupId')?.value) === String(pmWorkGroupId)
          );
          if (groupMatch) return groupMatch;
        }
        return active.length ? active[0] : matches[0];
      }
    }

    return undefined;
  }

  unmarkMatchingDriverComplaint(row: FormGroup): void {
    const complaintCtrl = this.findMatchingComplaint(row);
    if (complaintCtrl) {
      complaintCtrl.get('moveToWorkList')?.setValue(false);
      complaintCtrl.get('workGroupId')?.clearValidators();
      complaintCtrl.get('workItemId')?.clearValidators();
      complaintCtrl.get('workItemIds')?.clearValidators();
      complaintCtrl.get('workGroupId')?.updateValueAndValidity({ emitEvent: false });
      complaintCtrl.get('workItemId')?.updateValueAndValidity({ emitEvent: false });
      complaintCtrl.get('workItemIds')?.updateValueAndValidity({ emitEvent: false });
      complaintCtrl.updateValueAndValidity({ emitEvent: false });
      this.driverComplaints.updateValueAndValidity();
      this.cdr.markForCheck();
    }
  }

  onRemoveItem(row: FormGroup): void {
    if (this.isReadOnly) return;
    if (this.isWorkStatusCompleted(row)) {
      this.utilityService.showWarn(
        this.t('errorMessages.cannotDeleteCompletedWorkItem', 'Cannot remove a completed work item.')
      );
      return;
    }
    if (this.hasMechanicAssigned(row)) {
      this.utilityService.showWarn(
        this.t('errorMessages.cannotDeleteWorkItemWithMechanics', 'Cannot remove work item with assigned mechanics. Remove the mechanics first.')
      );
      return;
    }

    if (this.isFromDriverComplaint(row)) {
      this.pendingComplaintRemoveRow = row;
      this.showComplaintDeleteWarningDialog = true;
      this.cdr.markForCheck();
      return;
    }

    this.executeRemoveWorkflow(row);
  }

  confirmComplaintRemove(): void {
    const row = this.pendingComplaintRemoveRow;
    this.showComplaintDeleteWarningDialog = false;
    this.pendingComplaintRemoveRow = null;
    if (!row) return;

    this.unmarkMatchingDriverComplaint(row);
    this.executeRemoveWorkflow(row);
  }

  cancelComplaintRemove(): void {
    this.showComplaintDeleteWarningDialog = false;
    this.pendingComplaintRemoveRow = null;
    this.cdr.markForCheck();
  }

  private executeRemoveWorkflow(row: FormGroup): void {
    const isPreventive = row.get('isPreventive')?.value === true;
    if (isPreventive) {
      this.pendingRemoveRow = row;
      this.removalReason = row.get('reason')?.value || '';
      this.removalReasonSubmitted = false;
      this.showRemoveReasonDialog = true;
    } else {
      this.removePmItem.emit(row);
    }
    this.cdr.markForCheck();
  }

  confirmRemove(): void {
    if (!this.pendingRemoveRow) return;
    this.removalReasonSubmitted = true;
    const reasonTrimmed = this.removalReason?.trim() || '';
    if (!reasonTrimmed) {
      this.utilityService.showWarn(
        this.t('errorMessages.reasonRequired', 'Please enter a reason for removing this preventive work item.')
      );
      return;
    }

    if (!this.pendingRemoveRow.contains('reason')) {
      this.pendingRemoveRow.addControl('reason', this.fb.control(reasonTrimmed));
    } else {
      this.pendingRemoveRow.get('reason')?.setValue(reasonTrimmed);
    }

    const rowToRemove = this.pendingRemoveRow;
    this.showRemoveReasonDialog = false;
    this.pendingRemoveRow = null;
    this.removalReason = '';
    this.removalReasonSubmitted = false;

    this.removePmItem.emit(rowToRemove);
  }

  cancelRemove(): void {
    this.showRemoveReasonDialog = false;
    this.pendingRemoveRow = null;
    this.removalReason = '';
    this.removalReasonSubmitted = false;
  }

  // PM Form lazy dropdown state
  selectedWorkGroupData: any = null;
  selectedWorkItemData: any = null;

  workGroupEndpoint = 'itemWorkSubGroup/search-itemWorkSubGroup';
  workItemEndpoint = 'item/search-item';

  workGroupPayload = {
    page: 1, limit: 25,
    select: {
      id: true, itemWorkGroupMasterId: true,
      itemWorkSubGroup: { select: { id: true, codeType: true, codeValue: true } }
    },
    filters: { itemWorkGroupMaster: { itemWorkGroup: { codeValue: 'Fleet Maintenance' } } }
  };

  get workItemPayload(): any {
    const wgId = this.pmForm?.get('workGroupId')?.value;
    return {
      page: 1, limit: 100, sortBy: 'nameCode', sortOrder: 'asc',
      select: { id: true, nameCode: true, itemName: true, itemCode: true },
      filters: {
        ...(wgId ? { workSubGroupId: { equals: wgId } } : {}),
        goodsService: {
          codeValue: 'Services'
        }
      }
    };
  }

  workGroupResponseTransform = (res: any) => {
    const data = res?.data?.data || [];
    return data.map((item: any) => ({
      label: item.itemWorkSubGroup?.codeValue || item.codeValue || 'Unknown Group',
      value: item.id
    }));
  };

  workItemResponseTransform = (res: any) => {
    const data = res?.data?.data || [];
    return data.map((item: any) => ({
      label: item.nameCode || item.itemName || item.itemCode || 'Unknown Item',
      value: item.id
    }));
  };

  onLocalWorkGroupChange(option: any): void {
    this.selectedWorkGroupData = option ? { label: option.label, value: option.value } : null;
    this.workGroupChange.emit(false);
  }

  onLocalWorkItemChange(option: any): void {
    this.selectedWorkItemData = option ? { label: option.label, value: option.value } : null;
  }

  ngOnInit(): void {
    if (!this.pmLoading) {
      this.syncDriverComplaintsToWorkList();
    }
    this._refreshPmTableData();

    // Fetch vehicle initialKm & registrationDate exactly once when step 4 is activated.
    // vehicleInfoFetched is reset to false whenever the user selects a different vehicle,
    // so this will fire once per vehicle selection.
    if (this.store.vehicleNumber && !this.store.vehicleInfoFetched) {
      this.store.vehicleInfoFetched = true;
      this.facade.searchVehicleDetails(this.store.vehicleNumber).subscribe((details) => {
        if (details) {
          this.store.vehicleInfo = {
            ...(this.store.vehicleInfo || {}),
            initialKm: details.initialKm !== null ? details.initialKm : (this.store.vehicleInfo?.initialKm ?? null),
            registrationDate: details.registrationDate || this.store.vehicleInfo?.registrationDate || null
          };
          this.formArray.controls.forEach((ctrl) => {
            if (ctrl instanceof FormGroup) {
              this.recalculatePmDueStatusForRow(ctrl);
            }
          });
          this.cdr.markForCheck();
        }
      });
    }

    // Subscribe once — every FormArray mutation triggers a fresh array spread
    this.formArray.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this._refreshPmTableData();
        this.cdr.markForCheck();
      });

    // Listen for form resets to clear local audio recording variables
    this.pmForm.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        const urlVal = this.pmForm.get('audioUrl')?.value;
        const blobVal = this.pmForm.get('audioBlob')?.value;
        if (!urlVal && !blobVal) {
          this.audioUrl = null;
          this.audioBlob = null;
          this.isRecording = false;
          this.cdr.markForCheck();
        }
      });
  }

  private _getRowTypePriority(ctrl: any): number {
    const isComplaint = ctrl.get('isDriverComplaint')?.value === true || ctrl.get('remarks')?.value === 'From Driver Complaint';
    const isManual = ctrl.get('additional')?.value === true && ctrl.get('isPreventive')?.value !== true && !isComplaint;
    if (isManual) return 0;                                               // Manually added items first at top
    if (ctrl.get('isPreventive')?.value === true) return 1;             // PM schedule items second
    if (isComplaint) return 2; // Driver complaints third
    return 0;
  }

  private _refreshPmTableData(): void {
    const activeControls = (this.formArray?.controls || []).filter(ctrl => !ctrl.get('isRemoved')?.value);
    const sorted = [...activeControls].sort((a, b) => this._getRowTypePriority(a) - this._getRowTypePriority(b));
    this.pmTableData.set(sorted);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['formArray']) {
      // formArray input reference itself changed — resubscribe is NOT needed
      // because we subscribe inside ngOnInit after the first assignment,
      // but we do need to refresh the snapshot and re-wire valueChanges
      // if the FormArray instance itself was swapped out.
      this._refreshPmTableData();
      this.formArray.valueChanges
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => {
          this._refreshPmTableData();
          this.cdr.markForCheck();
        });
    }
    const scheduleJustLoaded = changes['pmScheduleLoaded'] && changes['pmScheduleLoaded'].currentValue === true;
    const loadingJustFinished = changes['pmLoading'] && changes['pmLoading'].currentValue === false && changes['pmLoading'].previousValue === true;
    if (scheduleJustLoaded || loadingJustFinished) {
      this.syncDriverComplaintsToWorkList();
    }
    if (changes['showPmFormPanel'] || changes['editingPmIndex']) {
      if (this.showPmFormPanel) {
        if (this.editingPmIndex !== null && this.formArray) {
          const ctrl = this.formArray.at(this.editingPmIndex);
          const url = ctrl.get('audioUrl')?.value;
          this.audioUrl = url ? this.getAudioUrl(url) : null;
          this.audioBlob = ctrl.get('audioBlob')?.value || null;
        } else {
          this.audioUrl = null;
          this.audioBlob = null;
        }
      } else {
        this.audioUrl = null;
        this.audioBlob = null;
        this.isRecording = false;
      }
    }
  }

  syncDriverComplaintsToWorkList(): void {
    if (this.isReadOnly) return;
    const { duplicateItems } = this.store.syncDriverComplaintsToWorkList(
      this.workGroupOptions,
      this.workItemOptions
    );

    if (this.duplicateModalTimeout) {
      clearTimeout(this.duplicateModalTimeout);
      this.duplicateModalTimeout = null;
    }

    if (duplicateItems.length > 0) {
      this.duplicateComplaintItems.set(duplicateItems);
      this.duplicateModalTimeout = setTimeout(() => {
        this.showDuplicatesDialog = true;
        this.cdr.markForCheck();
      }, 1000);
    } else {
      this.duplicateComplaintItems.set([]);
      this.showDuplicatesDialog = false;
    }

    this._refreshPmTableData();
    this.cdr.markForCheck();
  }

  // --- Local search filter for PM table (same design as master-list global search) ---
  filterGlobal = signal('');

  get filteredPmControls(): { ctrl: any; originalIndex: number }[] {
    const term = this.filterGlobal().toLowerCase().trim();
    return this.formArray.controls
      .map((ctrl, idx) => ({ ctrl, originalIndex: idx }))
      .filter(({ ctrl }) => {
        if (!term) return true;
        const wg = (ctrl.get('workGroupName')?.value ?? '').toLowerCase();
        const wi = (ctrl.get('workItemName')?.value ?? '').toLowerCase();
        const rem = (ctrl.get('remarks')?.value ?? '').toLowerCase();
        return wg.includes(term) || wi.includes(term) || rem.includes(term);
      });
  }

  // --- Inline Mechanic Assignment State ---
  showManageMechanicsDialog = false;
  activeRowIndex: number | null = null;
  activeWorkItemIndex = 0;
  activeWorkGroupId: string | null = null;
  activeWorkGroupName = '';
  activeWorkItemId: string | null = null;
  activeWorkItemName = '';
  filteredMechanics: DropdownOption[] = [];
  selectedMechanicId: string | null = null;
  selectedMechanicDetails: any = null;
  mechanicLoading = false;

  getMechanicsForWorkItem(workItemId: string): any[] {
    if (!this.formArray || !workItemId) return [];
    const row = this.formArray.controls.find(c => c.get('workItemId')?.value === workItemId);
    const mechanicsArray = row?.get('mechanics') as FormArray;
    if (!mechanicsArray) return [];
    return mechanicsArray.controls
      .map((ctrl, index) => ({
        index,
        control: ctrl,
        value: ctrl.value
      }));
  }

  isMechanicSaved(item: any): boolean {
    if (!item) return false;
    const val = item?.value || (item?.get ? item.value : item);
    if (val?.isSaved === true) return true;
    if (val?.id) return true;
    if (typeof item?.get === 'function') {
      if (item.get('isSaved')?.value === true) return true;
      if (item.get('id')?.value) return true;
    }
    return false;
  }

  isWorkStatusCompleted(row: any): boolean {
    const rawStatus = row?.get ? row.get('workStatus')?.value : row?.workStatus;
    if (!rawStatus) return false;
    const code = typeof rawStatus === 'string'
      ? rawStatus
      : (rawStatus.codeValue || rawStatus.code || rawStatus.name || rawStatus.nameCode || '');
    return typeof code === 'string' && code.trim().toLowerCase() === 'completed';
  }

  hasMechanicAssigned(row: any): boolean {
    const workItemId = row?.get ? row.get('workItemId')?.value : row?.workItemId;
    if (!workItemId) return false;
    return this.getMechanicsForWorkItem(workItemId).length > 0;
  }

  isDeleteDisabled(row: any): boolean {
    return this.isReadOnly || this.hasMechanicAssigned(row) || this.isWorkStatusCompleted(row);
  }

  getDeleteTooltip(row: any): string {
    if (this.isReadOnly) return '';
    if (this.isWorkStatusCompleted(row)) {
      return this.t('tooltips.cannotDeleteCompletedWorkItem', 'Cannot delete completed work item');
    }
    if (this.hasMechanicAssigned(row)) {
      return this.t('tooltips.cannotDeleteMechanicAssigned', 'Cannot delete work item with assigned mechanics');
    }
    return this.t('buttons.delete', 'Delete');
  }

  get missingSkillGroups(): string[] {
    if (!this.formArray) return [];

    const pmGroups = new Set<string>();
    this.formArray.controls.forEach(ctrl => {
      const wgName = ctrl.get('workGroupName')?.value;
      if (wgName && (!ctrl.get('isRemoved')?.value)) {
        pmGroups.add(wgName);
      }
    });

    const mechanicGroups = new Set<string>();
    this.formArray.controls.forEach(pmCtrl => {
      const ma = pmCtrl.get('mechanics') as FormArray;
      if (ma) {
        ma.controls.forEach(ctrl => {
          const wgName = ctrl.get('workSubGroupName')?.value;
          if (wgName) mechanicGroups.add(wgName);
        });
      }
    });

    return Array.from(pmGroups).filter(group => !mechanicGroups.has(group));
  }

  openManageMechanics(row: FormGroup): void {
    const rows = this.pmTableData();
    const index = rows.findIndex(r => r === row || (r.get('workItemId')?.value && r.get('workItemId')?.value === row.get('workItemId')?.value));
    this.activeWorkItemIndex = index >= 0 ? index : 0;
    this.loadWorkItemByIndex(this.activeWorkItemIndex);
    this.showManageMechanicsDialog = true;
  }

  loadWorkItemByIndex(index: number): void {
    const rows = this.pmTableData();
    if (!rows || index < 0 || index >= rows.length) return;

    this.activeWorkItemIndex = index;
    const row = rows[index];
    const workGroupId = row.get('workGroupId')?.value;
    const workGroupName = row.get('workGroupName')?.value;

    this.activeWorkGroupId = workGroupId || null;
    this.activeWorkGroupName = workGroupName || '';
    this.activeWorkItemId = row?.get('workItemId')?.value || null;
    this.activeWorkItemName = row?.get('workItemName')?.value || '';

    this.selectedMechanicId = null;
    this.selectedMechanicDetails = null;
    this.filteredMechanics = [];
    this.mechanicLoading = true;
    this.cdr.markForCheck();

    if (workGroupId) {
      this.facade.searchMechanics(workGroupId).subscribe({
        next: (options) => {
          this.filteredMechanics = options;
          this.mechanicLoading = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.filteredMechanics = [];
          this.mechanicLoading = false;
          this.cdr.markForCheck();
        }
      });
    } else {
      this.mechanicLoading = false;
      this.cdr.markForCheck();
    }
  }

  onPreviousWorkItem(): void {
    if (this.activeWorkItemIndex > 0) {
      this.loadWorkItemByIndex(this.activeWorkItemIndex - 1);
    }
  }

  onNextWorkItem(): void {
    const rows = this.pmTableData();
    if (this.activeWorkItemIndex < rows.length - 1) {
      this.loadWorkItemByIndex(this.activeWorkItemIndex + 1);
    }
  }

  get selectedMechanicSkill(): any {
    if (!this.selectedMechanicDetails) return null;
    return this.getMatchingSkill(this.selectedMechanicDetails, this.activeWorkGroupId);
  }

  getMatchingSkill(mechanicData: any, workGroupId: string | null): any {
    if (!mechanicData) return null;
    const matrix = mechanicData.skillMatrix || [];
    if (!Array.isArray(matrix) || matrix.length === 0) return null;

    if (workGroupId) {
      const match = matrix.find((s: any) =>
        s.workSubGroupId === workGroupId ||
        s.workSubGroup?.itemWorkSubGroupId === workGroupId ||
        s.workSubGroup?.id === workGroupId
      );
      if (match) return match;
    }
    return matrix[0];
  }

  onMechanicSelect(event: any): void {
    const mechanicId = event?.value;
    if (!mechanicId) {
      this.selectedMechanicDetails = null;
      return;
    }
    const option = this.filteredMechanics.find(o => o.value === mechanicId);
    this.selectedMechanicDetails = option?.data || null;
    this.cdr.markForCheck();
  }

  assignMechanic(): void {
    if (!this.selectedMechanicId || !this.selectedMechanicDetails || !this.activeWorkGroupId || !this.activeWorkItemId) return;

    // Check if mechanic is already assigned to this work item
    const alreadyAssigned = this.getMechanicsForWorkItem(this.activeWorkItemId).some(
      item => item.value.mechanicId === this.selectedMechanicId
    );

    if (alreadyAssigned) {
      this.utilityService.showWarn(this.t('warnMessages.mechanicAlreadyAssigned', 'Mechanic is already assigned to this work item'));
      this.selectedMechanicId = null;
      this.selectedMechanicDetails = null;
      this.cdr.markForCheck();
      return;
    }

    const data = this.selectedMechanicDetails;
    const matchingSkill = this.getMatchingSkill(data, this.activeWorkGroupId);
    const skillLevel = matchingSkill?.skillLevel?.codeValue || (typeof matchingSkill?.skillLevel === 'string' ? matchingSkill?.skillLevel : '') || '';
    const fromDate = matchingSkill?.fromDate || null;
    const toDate = matchingSkill?.toDate || null;

    const group = this.fb.group({
      id: [null],
      isSaved: [false],
      mechanicId: [data.id, Validators.required],
      name: [data.name || data.nameCode || ''],
      email: [data.email || ''],
      phone: [data.phone || ''],
      mechanicType: [data.mechanicType?.codeValue || (typeof data.mechanicType === 'string' ? data.mechanicType : '') || ''],
      skillLevel: [skillLevel],
      fromDate: [fromDate],
      toDate: [toDate],
      workSubGroupId: [this.activeWorkGroupId],
      workSubGroupName: [this.activeWorkGroupName],
      workItemId: [this.activeWorkItemId]
    });

    const row = this.formArray.controls.find(c => c.get('workItemId')?.value === this.activeWorkItemId);
    const mechanicsArray = row?.get('mechanics') as FormArray;
    if (mechanicsArray) {
      mechanicsArray.push(group);
    }
    this.selectedMechanicId = null;
    this.selectedMechanicDetails = null;
    this.cdr.markForCheck();
  }

  removeMechanic(itemOrIndex: any): void {
    if (this.isReadOnly) return;
    let idx = -1;
    let mechanicsArray: FormArray | null = null;
    
    if (itemOrIndex?.control) {
      const row = this.formArray.controls.find(c => {
         const ma = c.get('mechanics') as FormArray;
         return ma && ma.controls.includes(itemOrIndex.control);
      });
      mechanicsArray = row?.get('mechanics') as FormArray;
      idx = mechanicsArray ? mechanicsArray.controls.indexOf(itemOrIndex.control) : -1;
    } else if (typeof itemOrIndex === 'number') {
      idx = itemOrIndex;
      const row = this.formArray.controls.find(c => c.get('workItemId')?.value === this.activeWorkItemId);
      mechanicsArray = row?.get('mechanics') as FormArray;
    }

    if (idx >= 0 && mechanicsArray) {
      mechanicsArray.removeAt(idx);
      this.cdr.markForCheck();
    }
  }

  // --- Inline Table Row Editing Logic ---

  resyncPreventive(): void {
    this.refetchPreventive.emit();
  }

  addManualRow(): void {
    if (this.isReadOnly) return;

    // Check if there is an incomplete or currently editing manually added row
    const hasIncompleteManualRow = (this.formArray?.controls || []).some(ctrl => {
      if (ctrl.get('isRemoved')?.value) return false;
      const isManual = ctrl.get('additional')?.value === true && ctrl.get('isPreventive')?.value !== true && ctrl.get('isDriverComplaint')?.value !== true && ctrl.get('remarks')?.value !== 'From Driver Complaint';
      if (!isManual) return false;

      const isEditing = ctrl.get('isEditing')?.value === true;
      const hasWorkGroup = !!ctrl.get('workGroupId')?.value;
      const hasWorkItem = !!ctrl.get('workItemId')?.value;
      return isEditing || !hasWorkGroup || !hasWorkItem;
    });

    if (hasIncompleteManualRow) {
      this.utilityService.showWarn(
        this.t('errorMessages.completeCurrentRowFirst', 'Please complete the current manual work item before adding a new row.')
      );
      (this.formArray?.controls || []).forEach(ctrl => {
        const isManual = ctrl.get('additional')?.value === true && ctrl.get('isPreventive')?.value !== true && ctrl.get('isDriverComplaint')?.value !== true && ctrl.get('remarks')?.value !== 'From Driver Complaint';
        if (isManual) {
          const hasWorkGroup = !!ctrl.get('workGroupId')?.value;
          const hasWorkItem = !!ctrl.get('workItemId')?.value;
          const isEditing = ctrl.get('isEditing')?.value === true;
          if (isEditing || !hasWorkGroup || !hasWorkItem) {
            ctrl.patchValue({ isEditing: true });
            ctrl.markAllAsTouched();
          }
        }
      });
      this._refreshPmTableData();
      return;
    }

    const uniqueId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    const pmGroup = this.fb.group({
      id: [null as string | null],
      lineNo: [1],
      selected: [true],
      additional: [true],
      isPreventive: [false],
      isRemoved: [false],
      isEditing: [true],
      scheduleDetailId: [null as string | null],
      workGroupId: [null as string | null, Validators.required],
      workItemId: [null as string | null, Validators.required],
      lastJobDate: [null as string | null],
      lastJobKmRun: [null as number | null],
      lastJobSheetNumber: [null as string | null],
      dueKm: [null as number | null],
      dueDate: [null as string | null],
      overdueKm: [null as number | null],
      overdueDays: [null as number | null],
      remarks: [''],
      reason: [null as string | null],
      workGroupName: [''],
      workItemName: [''],
      everyRunKm: [null as number | null],
      periodDays: [null as number | null],
      mandatory: [false],
      uniqueId: [uniqueId],
      audioUrl: [null as string | null],
      audioBlob: [null as Blob | null],
      mechanics: this.fb.array([])
    });
    this.formArray.insert(0, pmGroup);
    this._refreshPmTableData();
    this.cdr.markForCheck();
  }

  toggleRowEdit(row: FormGroup): void {
    if (this.isReadOnly) return;

    const currentEditing = row.get('isEditing')?.value === true;

    if (currentEditing) {
      row.markAllAsTouched();
      const wgId = row.get('workGroupId')?.value;
      const wiId = row.get('workItemId')?.value;
      if (!wgId || !wiId) {
        this.utilityService.showWarn(
          this.t('errorMessages.selectWorkGroupAndItem', 'Please select both Work Group and Work Item for this row.')
        );
        return;
      }
      row.patchValue({ isEditing: false });
    } else {
      const hasOtherIncomplete = (this.formArray?.controls || []).some(ctrl => {
        if (ctrl === row || ctrl.get('isRemoved')?.value) return false;
        const isManual = ctrl.get('additional')?.value === true && ctrl.get('isPreventive')?.value !== true && ctrl.get('isDriverComplaint')?.value !== true && ctrl.get('remarks')?.value !== 'From Driver Complaint';
        if (!isManual) return false;

        const isEditing = ctrl.get('isEditing')?.value === true;
        const hasWorkGroup = !!ctrl.get('workGroupId')?.value;
        const hasWorkItem = !!ctrl.get('workItemId')?.value;
        return isEditing || !hasWorkGroup || !hasWorkItem;
      });

      if (hasOtherIncomplete) {
        this.utilityService.showWarn(
          this.t('errorMessages.completeCurrentRowFirst', 'Please complete the current manual work item before editing another.')
        );
        return;
      }

      row.patchValue({ isEditing: true });
    }
    this._refreshPmTableData();
    this.cdr.markForCheck();
  }

  getRowWorkItemPayload(workGroupId: string | null): any {
    return {
      page: 1, limit: 100, sortBy: 'nameCode', sortOrder: 'asc',
      select: { id: true, nameCode: true, itemName: true, itemCode: true },
      filters: {
        ...(workGroupId ? { workSubGroupId: { equals: workGroupId } } : {}),
        goodsService: {
          codeValue: 'Services'
        }
      }
    };
  }

  onRowWorkGroupChange(option: any, row: FormGroup): void {
    const workGroupName = option?.label || '';
    row.patchValue({
      workGroupName: workGroupName,
      workItemId: null,
      workItemName: ''
    });
    this.cdr.markForCheck();
  }

  onRowWorkItemChange(option: any, row: FormGroup): void {
    const workItemName = option?.label || '';
    row.patchValue({
      workItemName: workItemName
    });

    const workItemId = option?.value;
    if (workItemId) {
      const isDuplicate = this.formArray.controls.some((ctrl) => {
        return ctrl !== row && !ctrl.get('isRemoved')?.value && ctrl.get('workItemId')?.value === workItemId;
      });
      if (isDuplicate) {
        this.utilityService.showWarn(this.t('errorMessages.duplicateWorkItem', 'This work item is already in the list.'));
        row.get('workItemId')?.setValue(null);
        row.get('workItemName')?.setValue('');
        this.cdr.markForCheck();
        return;
      }

      const sched = this.store.findScheduleDetail(workItemId);
      if (sched) {
        row.patchValue({
          scheduleDetailId: sched.id,
          everyRunKm: sched.everyRunKm || null,
          periodDays: sched.periodDays || null,
          mandatory: sched.mandatory || false
        });
      } else {
        row.patchValue({
          scheduleDetailId: null,
          everyRunKm: null,
          periodDays: null,
          mandatory: false
        });
      }

      this.recalculatePmDueStatusForRow(row);
    }
    this.cdr.markForCheck();
  }

  recalculatePmDueStatusForRow(row: FormGroup): void {
    const lastJobKmRunVal = row.get('lastJobKmRun')?.value;
    const lastJobDateVal = row.get('lastJobDate')?.value;
    const everyRunKm = row.get('everyRunKm')?.value;
    const periodDays = row.get('periodDays')?.value;

    const fallbackKm = (lastJobKmRunVal !== null && lastJobKmRunVal !== undefined)
      ? Number(lastJobKmRunVal)
      : (this.store.vehicleInfo?.initialKm ?? 0);

    const fallbackDate = lastJobDateVal
      || this.store.vehicleInfo?.registrationDate
      || null;
    console.log("date : ", fallbackDate)

    console.log({
      lastJobKmRun: fallbackKm,
      lastJobDate: fallbackDate,
      everyRunKm: everyRunKm,
      periodDays: periodDays,
      currentKm: this.store.currentKm
    })
    const res = this.store.calculateDueStatusWithValues({
      lastJobKmRun: fallbackKm,
      lastJobDate: fallbackDate,
      everyRunKm: everyRunKm,
      periodDays: periodDays,
      currentKm: this.store.currentKm
    });

    const overdueKmVal = res.overDueKm !== undefined ? res.overDueKm : null;
    const overdueDaysVal = res.overDueDays !== undefined ? res.overDueDays : null;
    const isDue = (overdueKmVal !== null && overdueKmVal > 0) || (overdueDaysVal !== null && overdueDaysVal > 0);

    row.patchValue({
      overdueKm: overdueKmVal,
      overdueDays: overdueDaysVal,
      dueDate: row.get('id')?.value ? (row.get('dueDate')?.value || null) : (res.dueDate || null),
      dueKm: everyRunKm ? (fallbackKm + everyRunKm) : null,
      selected: isDue
    }, { emitEvent: false });
    this.cdr.markForCheck();
  }

  // --- Row-level Audio Recording Logic ---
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
        this._refreshPmTableData();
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
    this._refreshPmTableData();
    this.cdr.markForCheck();
  }

  // --- Audio Recording Logic (Form Backup) ---
  async startRecording(): Promise<void> {
    try {
      if (this.isRecording && this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
        this.mediaRecorder.stop();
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
        if (this.audioChunks.length > 0) {
          this.audioBlob = new Blob(this.audioChunks, { type: 'audio/webm' });
          const objUrl = URL.createObjectURL(this.audioBlob);
          this.audioUrl = this.sanitizer.bypassSecurityTrustResourceUrl(objUrl);

          // Update form group
          let uniqueId = this.pmForm.get('uniqueId')?.value;
          if (!uniqueId) {
            uniqueId = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
          }
          if (!this.pmForm.contains('uniqueId')) {
            this.pmForm.addControl('uniqueId', this.fb.control(uniqueId));
          } else {
            this.pmForm.get('uniqueId')?.setValue(uniqueId);
          }
          if (!this.pmForm.contains('audioUrl')) {
            this.pmForm.addControl('audioUrl', this.fb.control(objUrl));
          } else {
            this.pmForm.get('audioUrl')?.setValue(objUrl);
          }
          if (!this.pmForm.contains('audioBlob')) {
            this.pmForm.addControl('audioBlob', this.fb.control(this.audioBlob));
          } else {
            this.pmForm.get('audioBlob')?.setValue(this.audioBlob);
          }
        }
        this.isRecording = false;
        // Stop all tracks
        stream.getTracks().forEach(track => track.stop());
        this.cdr.markForCheck();
      };

      this.mediaRecorder.start(100);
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
    this.pmForm.get('audioUrl')?.setValue(null);
    this.pmForm.get('audioBlob')?.setValue(null);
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
}
