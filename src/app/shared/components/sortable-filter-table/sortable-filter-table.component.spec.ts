import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component, TemplateRef, viewChild } from '@angular/core';
import {
  ProcessedRow,
  SortableFilterColumn,
  SortableFilterTableComponent,
} from './sortable-filter-table.component';
import { TranslationService } from '@/core/i18n';

@Component({
  standalone: true,
  imports: [SortableFilterTableComponent],
  template: `
    <app-sortable-filter-table
      [data]="testData"
      [columns]="testColumns"
      [actionTemplate]="testActionTpl"
      [actionHeader]="'Actions'"
      [cellTemplates]="{ customCol: customCellTpl }"
      [paginator]="usePaginator"
      [rows]="pageSize"
    >
    </app-sortable-filter-table>

    <ng-template #testActionTpl let-row let-origIdx="origIdx">
      <button class="test-action-btn" (click)="onActionClick(row, origIdx)">Action {{ origIdx }}</button>
    </ng-template>

    <ng-template #customCellTpl let-row let-origIdx="origIdx" let-val="displayValue">
      <span class="custom-val">Custom: {{ val }} ({{ origIdx }})</span>
    </ng-template>
  `,
})
class TestHostComponent {
  testData: any[] = [
    { id: '1', code: 'C10', name: 'Zeta', amount: 300, nested: { val: 'A' } },
    { id: '2', code: 'C02', name: 'Beta', amount: 50, nested: { val: 'B' } },
    { id: '3', code: 'C05', name: 'Alpha', amount: 1200, nested: { val: 'C' } },
  ];

  testColumns: SortableFilterColumn[] = [
    { key: 'code', header: 'Code', sortable: true, filterable: true },
    { key: 'name', header: 'Name', sortable: true, filterable: true },
    { key: 'amount', header: 'Amount', sortable: true, filterable: true },
    {
      key: 'customCol',
      header: 'Custom',
      sortable: true,
      getValue: (row) => `Resolved-${row.code}`,
    },
    { key: 'nested.val', header: 'Nested', sortable: true },
  ];

  usePaginator = false;
  pageSize = 10;
  lastActionRow: any = null;
  lastActionIdx: number = -1;

  readonly testActionTplRef = viewChild<TemplateRef<any>>('testActionTpl');
  readonly customCellTplRef = viewChild<TemplateRef<any>>('customCellTpl');

  get testActionTpl(): TemplateRef<any> | null {
    return this.testActionTplRef() || null;
  }

  get customCellTpl(): TemplateRef<any> | null {
    return this.customCellTplRef() || null;
  }

  onActionClick(row: any, origIdx: number): void {
    this.lastActionRow = row;
    this.lastActionIdx = origIdx;
  }
}

describe('SortableFilterTableComponent', () => {
  let fixture: ComponentFixture<SortableFilterTableComponent>;
  let component: SortableFilterTableComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SortableFilterTableComponent, TestHostComponent],
      providers: [
        {
          provide: TranslationService,
          useValue: {
            translate: (k: string, f?: string) => f || k,
            t: (k: string, f?: string) => f || k,
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SortableFilterTableComponent);
    component = fixture.componentInstance;
  });

  it('should create the component with expected default inputs', () => {
    expect(component).toBeTruthy();
    expect(component.data).toEqual([]);
    expect(component.columns).toEqual([]);
    expect(component.rowsVisible).toBe(10);
    expect(component.multiSort).toBe(true);
    expect(component.paginator).toBe(false);
  });

  it('should pre-compute display matrix and preserve original row indices', () => {
    component.columns = [
      { key: 'code', header: 'Code' },
      { key: 'name', header: 'Name' },
      { key: 'custom', header: 'Custom', getValue: (row) => `Custom-${row.name}` },
    ];
    component.data = [
      { code: 'B01', name: 'Beta' },
      { code: 'A01', name: 'Alpha' },
    ];

    component.ngOnChanges({
      data: { currentValue: component.data, previousValue: [], firstChange: true, isFirstChange: () => true },
      columns: { currentValue: component.columns, previousValue: [], firstChange: true, isFirstChange: () => true },
    });
    fixture.detectChanges();

    const processed = component.processedData;
    expect(processed.length).toBe(2);
    expect(processed[0].originalIndex).toBe(0);
    expect(processed[0].displayValues).toEqual(['B01', 'Beta', 'Custom-Beta']);
    expect(processed[1].originalIndex).toBe(1);
    expect(processed[1].displayValues).toEqual(['A01', 'Alpha', 'Custom-Alpha']);
  });

  it('should sort numeric values properly (both numbers and numeric strings)', () => {
    component.columns = [{ key: 'amount', header: 'Amount', sortable: true }];
    component.data = [
      { amount: 1200 },
      { amount: 50 },
      { amount: 300 },
    ];

    component.ngOnChanges({
      data: { currentValue: component.data, previousValue: [], firstChange: true, isFirstChange: () => true },
      columns: { currentValue: component.columns, previousValue: [], firstChange: true, isFirstChange: () => true },
    });

    // 1. Ascending sort
    component.toggleSort('amount');
    let processed = component.processedData;
    expect(processed.map((p) => p.row.amount)).toEqual([50, 300, 1200]);
    expect(processed.map((p) => p.originalIndex)).toEqual([1, 2, 0]);

    // 2. Descending sort
    component.toggleSort('amount');
    processed = component.processedData;
    expect(processed.map((p) => p.row.amount)).toEqual([1200, 300, 50]);
    expect(processed.map((p) => p.originalIndex)).toEqual([0, 2, 1]);

    // 3. Clear sort
    component.toggleSort('amount');
    processed = component.processedData;
    expect(processed.map((p) => p.row.amount)).toEqual([1200, 50, 300]);
    expect(processed.map((p) => p.originalIndex)).toEqual([0, 1, 2]);
  });

  it('should support multi-level sorting across multiple columns', () => {
    component.columns = [
      { key: 'category', header: 'Category', sortable: true },
      { key: 'score', header: 'Score', sortable: true },
    ];
    component.data = [
      { category: 'A', score: 20 },
      { category: 'B', score: 10 },
      { category: 'A', score: 50 },
      { category: 'B', score: 40 },
    ];

    component.ngOnChanges({
      data: { currentValue: component.data, previousValue: [], firstChange: true, isFirstChange: () => true },
      columns: { currentValue: component.columns, previousValue: [], firstChange: true, isFirstChange: () => true },
    });

    component.toggleSort('category'); // Category asc
    component.toggleSort('score'); // Score asc

    const processed = component.processedData;
    expect(processed.map((p) => `${p.row.category}-${p.row.score}`)).toEqual([
      'A-20',
      'A-50',
      'B-10',
      'B-40',
    ]);
    expect(component.getSortOrderBadge('category')).toBe(1);
    expect(component.getSortOrderBadge('score')).toBe(2);
  });

  it('should filter columns case-insensitively with debounce without mutating original data', async () => {
    component.columns = [
      { key: 'name', header: 'Name', filterable: true },
      { key: 'city', header: 'City', filterable: true },
    ];
    component.data = [
      { name: 'Alice Smith', city: 'Mumbai' },
      { name: 'Bob Jones', city: 'Delhi' },
      { name: 'Alice Brown', city: 'Pune' },
    ];

    component.ngOnInit();
    component.ngOnChanges({
      data: { currentValue: component.data, previousValue: [], firstChange: true, isFirstChange: () => true },
      columns: { currentValue: component.columns, previousValue: [], firstChange: true, isFirstChange: () => true },
    });

    expect(component.processedData.length).toBe(3);

    // Filter by 'alice'
    component.onFilterTyped('name', 'alice');
    await new Promise((resolve) => setTimeout(resolve, 200));

    expect(component.hasActiveFilters).toBe(true);
    expect(component.isFiltered('name')).toBe(true);
    expect(component.processedData.length).toBe(2);
    expect(component.processedData[0].originalIndex).toBe(0);
    expect(component.processedData[1].originalIndex).toBe(2);

    // Clear filter
    component.clearFilter('name');
    expect(component.hasActiveFilters).toBe(false);
    expect(component.processedData.length).toBe(3);
  });

  it('should clear all filters and all sorts via toolbar actions', async () => {
    component.columns = [
      { key: 'code', header: 'Code', sortable: true, filterable: true },
    ];
    component.data = [{ code: 'C2' }, { code: 'C1' }];

    component.ngOnInit();
    component.ngOnChanges({
      data: { currentValue: component.data, previousValue: [], firstChange: true, isFirstChange: () => true },
      columns: { currentValue: component.columns, previousValue: [], firstChange: true, isFirstChange: () => true },
    });

    component.toggleSort('code');
    component.onFilterTyped('code', 'C1');
    await new Promise((resolve) => setTimeout(resolve, 200));

    expect(component.hasActiveSort).toBe(true);
    expect(component.hasActiveFilters).toBe(true);

    component.clearAllFilters();
    expect(component.hasActiveFilters).toBe(false);

    component.clearAllSorts();
    expect(component.hasActiveSort).toBe(false);
  });

  it('should paginate rows correctly when paginator is enabled', () => {
    component.paginator = true;
    component.rows = 2;
    component.columns = [{ key: 'id', header: 'ID' }];
    component.data = [{ id: '1' }, { id: '2' }, { id: '3' }, { id: '4' }, { id: '5' }];

    component.ngOnInit();
    component.ngOnChanges({
      data: { currentValue: component.data, previousValue: [], firstChange: true, isFirstChange: () => true },
      columns: { currentValue: component.columns, previousValue: [], firstChange: true, isFirstChange: () => true },
      rows: { currentValue: 2, previousValue: 10, firstChange: false, isFirstChange: () => false },
    });

    expect(component.isPaginator).toBe(true);
    expect(component.displayedRows.length).toBe(2);
    expect(component.displayedRows[0].row.id).toBe('1');
    expect(component.displayedRows[1].row.id).toBe('2');

    // Page 2
    component.onPageChange({ first: 2, rows: 2 });
    expect(component.displayedRows.length).toBe(2);
    expect(component.displayedRows[0].row.id).toBe('3');
    expect(component.displayedRows[1].row.id).toBe('4');
  });

  it('should pass originalIndex to action template even after sorting and filtering in host component', async () => {
    const hostFixture = TestBed.createComponent(TestHostComponent);
    const host = hostFixture.componentInstance;
    hostFixture.detectChanges();

    const tableComp = hostFixture.debugElement.children[0].componentInstance as SortableFilterTableComponent;

    // Filter by Alpha
    tableComp.onFilterTyped('name', 'Alpha');
    await new Promise((resolve) => setTimeout(resolve, 200));
    hostFixture.detectChanges();

    expect(tableComp.displayedRows.length).toBe(1);
    expect(tableComp.displayedRows[0].originalIndex).toBe(2); // 'Alpha' was index 2 in testData

    // Trigger action button
    const actionBtn = hostFixture.nativeElement.querySelector('.test-action-btn') as HTMLButtonElement;
    expect(actionBtn).toBeTruthy();
    actionBtn.click();

    expect(host.lastActionIdx).toBe(2);
    expect(host.lastActionRow.name).toBe('Alpha');
  });
});
