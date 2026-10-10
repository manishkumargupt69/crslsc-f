import { TranslationService } from '@/core/i18n/translation.service';
import { Component, OnInit, inject, ChangeDetectionStrategy, ChangeDetectorRef, TemplateRef, ViewChild, AfterViewInit, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { primeNgModules } from '@/importPrimeNg';
import { JobSheetFormStore } from '../../job-sheet-form.store';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';

@Component({
  selector: 'app-step7-missed-preventive',
  standalone: true,
  imports: [CommonModule, primeNgModules, SortableFilterTableComponent],
  templateUrl: './step7-missed-preventive.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Step7MissedPreventiveComponent implements OnInit, AfterViewInit {
  private cdr = inject(ChangeDetectorRef);
  readonly store = inject(JobSheetFormStore);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  loading = false;
  missedItems: any[] = [];

  @Output() onMoveToWorkList = new EventEmitter<any>();

  @ViewChild('mandatoryCol') mandatoryCol!: TemplateRef<any>;
  @ViewChild('overdueKmCol') overdueKmCol!: TemplateRef<any>;
  @ViewChild('overdueDaysCol') overdueDaysCol!: TemplateRef<any>;
  @ViewChild('reasonCol') reasonCol!: TemplateRef<any>;
  @ViewChild('snoCol') snoCol!: TemplateRef<any>;

  cellTemplates: Record<string, TemplateRef<any>> = {};

  readonly tableColumns: SortableFilterColumn[] = [
    { key: 'lineNo', header: '#', sortable: false, filterable: false, minWidth: '3rem', align: 'center' },
    { key: 'workGroupName', header: this.t('label.workGroup', 'Work Group'), minWidth: '14rem' },
    { key: 'workItemName', header: this.t('label.workItem', 'Work Item'), minWidth: '14rem' },
    { key: 'mandatory', header: this.t('label.mandatory', 'Mandatory'), minWidth: '6rem', align: 'center', getValue: (row) => (row?.mandatory === true || row?.get?.('mandatory')?.value === true) ? 'Yes' : 'No' },
    { key: 'overdueKm', header: this.t('label.overdueKm', 'Overdue KM'), minWidth: '9rem', align: 'center' },
    { key: 'overdueDays', header: this.t('label.overdueDate', 'Overdue Days'), minWidth: '9rem', align: 'center' },
    { key: 'reason', header: this.t('label.reason', 'Reason'), minWidth: '14rem' }
  ];

  ngOnInit() {
    this.loadMissedItems();
  }

  ngAfterViewInit(): void {
    this.cellTemplates = {
      lineNo: this.snoCol,
      mandatory: this.mandatoryCol,
      overdueKm: this.overdueKmCol,
      overdueDays: this.overdueDaysCol,
      reason: this.reasonCol
    };
    this.cdr.markForCheck();
  }

  loadMissedItems() {
    this.missedItems = (this.store.preventiveMaintenances?.controls || [])
      .filter(ctrl => ctrl.get('isPreventive')?.value === true && ctrl.get('isRemoved')?.value === true)
      .map(ctrl => ctrl.value);
    this.cdr.markForCheck();
  }

  moveToWorkList(item: any) {
    this.onMoveToWorkList.emit(item);
    setTimeout(() => {
      this.loadMissedItems();
    }, 100);
  }
}
