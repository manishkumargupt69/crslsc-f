import {
  Component, Input, Output, EventEmitter, ChangeDetectionStrategy, ChangeDetectorRef,
  OnInit, OnChanges, SimpleChanges, signal, TemplateRef, ViewChild, AfterViewInit, DestroyRef, inject
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormsModule, FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { primeNgModules } from '@/importPrimeNg';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { LazyMultiselectDropdownComponent } from '@/shared/lazy-multiselect-dropdown/lazy-multiselect-dropdown.component';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';

@Component({
  selector: 'app-ext-js-step2-complaints',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule, ReactiveFormsModule, FormsModule, primeNgModules,
    LazyDropdownComponent, LazyMultiselectDropdownComponent, SortableFilterTableComponent
  ],
  templateUrl: './ext-js-step2-complaints.component.html',
})
export class ExtJsStep2ComplaintsComponent implements OnInit, OnChanges, AfterViewInit {
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private cdr = inject(ChangeDetectorRef);
  private utilityService = inject(UtilityService);
  private fb = inject(FormBuilder);
  private destroyRef = inject(DestroyRef);

  private knownWorkItemLabels = new Map<string, string>();

  @Input({ required: true }) formArray!: FormArray;
  @Input() isReadOnly = false;

  // ── Table Signal ──────────────────────────────────────────────────────────
  readonly tableData = signal<any[]>([]);
  readonly editingRowKeys = signal<Set<string>>(new Set());

  // ── ViewChild Templates ───────────────────────────────────────────────────
  @ViewChild('lineNoCol', { static: false }) lineNoCol!: TemplateRef<any>;
  @ViewChild('workGroupCol', { static: false }) workGroupCol!: TemplateRef<any>;
  @ViewChild('workItemCol', { static: false }) workItemCol!: TemplateRef<any>;
  @ViewChild('complaintCol', { static: false }) complaintCol!: TemplateRef<any>;
  @ViewChild('actionRemarksCol', { static: false }) actionRemarksCol!: TemplateRef<any>;
  @ViewChild('moveToWorkListCol', { static: false }) moveToWorkListCol!: TemplateRef<any>;

  cellTemplates: Record<string, TemplateRef<any>> = {};

  // ── Endpoints / Payloads ─────────────────────────────────────────────────
  workGroupEndpoint = 'itemWorkSubGroup/search-itemWorkSubGroup';
  workItemEndpoint  = 'item/search-item';

  workGroupPayload = {
    page: 1, limit: 25,
    select: {
      id: true, itemWorkGroupMasterId: true,
      itemWorkSubGroup: { select: { id: true, codeType: true, codeValue: true } }
    },
    filters: {
      itemWorkGroupMaster: { itemWorkGroup: { codeValue: 'Fleet Maintenance' } }
    }
  };

  // ── Columns ───────────────────────────────────────────────────────────────
  readonly columns: SortableFilterColumn[] = [
    { key: 'lineNo',          header: '#',                                                          sortable: false, filterable: false, minWidth: '3rem',  align: 'center' },
    { key: 'complaint',       header: this.t('label.complaint', 'Complaint') + ' *',                minWidth: '16rem' },
    { key: 'workGroupName',   header: this.t('label.workGroup', 'Work Group'),                      minWidth: '14rem' },
    { key: 'workItemName',    header: this.t('label.workItem', 'Work Item'),                        minWidth: '14rem' },
    { key: 'actionRemarks',   header: this.t('label.actionRemarks', 'Action / Remarks'),            minWidth: '14rem' },
    { key: 'moveToWorkList',  header: this.t('label.moveToWorkList', 'Move to Work List'),          minWidth: '8rem',  align: 'center', sortable: false, filterable: false },
  ];

  // ── Response Transforms ───────────────────────────────────────────────────
  workGroupResponseTransform = (res: any) =>
    (res?.data?.data || []).map((item: any) => ({
      label: item.itemWorkSubGroup?.codeValue || 'Unknown Group', value: item.id
    }));

  workItemResponseTransform = (res: any) =>
    (res?.data?.data || []).map((item: any) => {
      const label = item.nameCode || item.itemName || 'Unknown Item';
      if (item.id && label) this.knownWorkItemLabels.set(String(item.id), label);
      return { label, value: item.id };
    });

  getRowWorkItemPayload(workGroupId: string | null): any {
    return {
      page: 1, limit: 100, sortBy: 'nameCode', sortOrder: 'asc',
      select: { id: true, nameCode: true, itemName: true, itemCode: true },
      filters: {
        ...(workGroupId ? { workSubGroupId: { equals: workGroupId } } : {}),
        goodsService: { codeValue: 'Services' }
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
        const cached = this.knownWorkItemLabels.get(String(id));
        if (cached) list.push({ label: cached, value: id });
      }
    });
    return list;
  }

  onRowWorkItemMultiSelect(selectedOpts: any[], row: FormGroup): void {
    const selectedIds = (selectedOpts || []).map((o: any) => o?.value || o);
    if (Array.isArray(selectedOpts)) {
      selectedOpts.forEach((o: any) => {
        if (o?.value && o?.label) this.knownWorkItemLabels.set(String(o.value), o.label);
      });
    }
    const firstOpt = Array.isArray(selectedOpts) ? selectedOpts[0] : null;
    const firstId = firstOpt?.value || selectedIds[0] || null;
    const firstName = firstOpt?.label || (firstId ? this.knownWorkItemLabels.get(String(firstId)) : '');
    row.get('workItemId')?.setValue(firstId, { emitEvent: false });
    if (firstName) row.get('workItemName')?.setValue(firstName, { emitEvent: false });
    this.cdr.markForCheck();
  }

  onRowWorkGroupChange(event: any, row: FormGroup): void {
    const label = event?.label || '';
    row.get('workGroupName')?.setValue(label, { emitEvent: false });
    row.get('workItemId')?.setValue(null, { emitEvent: false });
    row.get('workItemName')?.setValue('', { emitEvent: false });
    row.get('workItemIds')?.setValue([], { emitEvent: false });
    this.cdr.markForCheck();
  }

  getWorkGroupName(id: string, fallback: string): string {
    return fallback || id || '—';
  }

  getWorkItemName(id: string, fallback: string): string {
    if (fallback) return fallback;
    return this.knownWorkItemLabels.get(String(id)) || id || '—';
  }

  // ── Row editing ───────────────────────────────────────────────────────────
  isRowEditing(idx: number, _row: FormGroup): boolean {
    return this.editingRowKeys().has(String(idx));
  }

  startEditRow(idx: number): void {
    const keys = new Set(this.editingRowKeys());
    keys.add(String(idx));
    this.editingRowKeys.set(keys);
    this.cdr.markForCheck();
  }

  saveRow(idx: number): void {
    const ctrl = this.formArray.at(idx) as FormGroup;
    ctrl.markAllAsTouched();
    if (ctrl.invalid) return;
    const keys = new Set(this.editingRowKeys());
    keys.delete(String(idx));
    this.editingRowKeys.set(keys);
    this.cdr.markForCheck();
  }

  deleteRow(idx: number): void {
    this.formArray.removeAt(idx);
    this._refreshTableData();
  }

  addManualComplaint(): void {
    const row = this.fb.group({
      workGroupId:    [null],
      workGroupName:  [''],
      workItemId:     [null],
      workItemIds:    [[]],
      workItemName:   [''],
      complaint:      ['', Validators.required],
      actionRemarks:  [''],
      moveToWorkList: [false],
    });
    this.formArray.push(row);
    const newIdx = this.formArray.length - 1;
    this._refreshTableData();
    this.startEditRow(newIdx);
    this.cdr.markForCheck();
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────
  ngOnInit(): void {
    this._refreshTableData();
    this.formArray.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this._refreshTableData();
        this.cdr.markForCheck();
      });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['formArray'] && !changes['formArray'].firstChange) {
      this._refreshTableData();
    }
  }

  ngAfterViewInit(): void {
    this.cellTemplates = {
      lineNo:        this.lineNoCol,
      workGroupName: this.workGroupCol,
      workItemName:  this.workItemCol,
      complaint:     this.complaintCol,
      actionRemarks: this.actionRemarksCol,
      moveToWorkList: this.moveToWorkListCol,
    };
    this.cdr.markForCheck();
  }

  private _refreshTableData(): void {
    this.tableData.set([...this.formArray.controls]);
  }
}
