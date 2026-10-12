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
import { OemService } from '../oem.service';
import { OEM_ENDPOINTS, QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';

@Component({
  selector: 'app-product-form',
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
  templateUrl: './product-form.component.html',
  styleUrl: './product-form.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class ProductFormComponent implements OnInit, AfterViewInit {
  private oemService = inject(OemService);
  private utilityService = inject(UtilityService);
  private router = inject(Router);
  private translationService = inject(TranslationService);
  private cdr = inject(ChangeDetectorRef);
  readonly t = this.translationService.translate.bind(this.translationService);

  @ViewChild('sortableTable') sortableTable!: SortableFilterTableComponent;
  @ViewChild('lineNoCol', { static: false }) lineNoCol!: TemplateRef<any>;
  @ViewChild('productCol', { static: false }) productCol!: TemplateRef<any>;
  @ViewChild('descriptionCol', { static: false }) descriptionCol!: TemplateRef<any>;
  @ViewChild('actionCol', { static: false }) actionCol!: TemplateRef<any>;
  @ViewChild('productHeader', { static: false }) productHeader!: TemplateRef<any>;

  cellTemplatesMap: { [key: string]: TemplateRef<any> } = {};
  headerTemplatesMap: { [key: string]: TemplateRef<any> } = {};

  model: any = { oemId: null };
  selectedOemProducts: any[] = [];
  selectedOemOption: any = null;

  isEditMode = false;
  showDeleteDialog = false;
  deleteTarget: any = null;
  editingProduct: any = null;
  isSaving = false;

  oemEndpoint = OEM_ENDPOINTS.GET_ALL;
  productEndpoint = QUICK_CODE_ENDPOINTS.GET_ALL;

  tableColumns: SortableFilterColumn[] = [];

  get hasActiveEdit(): boolean {
    return !!this.editingProduct || this.selectedOemProducts.some((p: any) => p.editing || !p.id);
  }

  get oemPayload(): any {
    return {
      sortBy: 'name',
      sortOrder: 'asc',
      select: {
        id: true,
        name: true
      }
    };
  }

  get productPayload(): any {
    return {
      filters: { codeType: 'OEMProduct' },
      sortBy: 'codeValue',
      sortOrder: 'asc'
    };
  }

  ngOnInit(): void {
    this.initColumns();
    const nav = window.history.state;
    if (nav?.row) {
      const row = nav.row;
      this.model.oemId = row.oemId || row.id;
      this.isEditMode = true;
      this.selectedOemOption = {
        id: this.model.oemId,
        name: row.oem?.name || row.name || ''
      };
      this.loadProducts();
    }
  }

  ngAfterViewInit(): void {
    this.cellTemplatesMap = {
      lineNo: this.lineNoCol,
      productId: this.productCol,
      description: this.descriptionCol
    };
    this.headerTemplatesMap = {
      productId: this.productHeader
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
        minWidth: '4rem',
        align: 'center'
      },
      {
        key: 'productId',
        header: this.t('label.product', 'Product'),
        sortable: true,
        filterable: true,
        minWidth: '16rem',
        getValue: (row: any) => row.productName || row.selectedProductOption?.codeValue || ''
      },
      {
        key: 'description',
        header: this.t('label.description', 'Description'),
        sortable: true,
        filterable: true,
        minWidth: '20rem',
        getValue: (row: any) => row.description || ''
      }
    ];
  }

  onOemValueChange(oemId: any): void {
    this.model.oemId = oemId;
    this.selectedOemProducts = [];
    this.editingProduct = null;
    this.loadProducts();
  }

  onOemSelect(option: any): void {
    this.selectedOemOption = option;
  }

  loadProducts(): void {
    if (!this.model.oemId) {
      return;
    }
    const payload = {
      filters: { oemId: this.model.oemId },
      sortBy: 'createdAt',
      sortOrder: 'asc',
      include: { product: { select: { codeValue: true, id: true } } }
    };
    this.oemService.getOemProduct(payload).subscribe({
      next: (response: any) => {
        const products = response?.data?.data || [];
        this.selectedOemProducts = products.map((p: any) => ({
          id: p.id,
          productId: p.productId || null,
          productName: p.product?.codeValue || '',
          selectedProductOption: p.product ? { ...p.product, id: p.productId } : null,
          description: p.description || '',
          editing: false
        }));
        this.editingProduct = null;
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.utilityService.showError(
          err?.error?.message || this.t('common.productFetchFailed', 'Failed to load product details.')
        );
      }
    });
  }

  addNewProductRow(): void {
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
      productId: null,
      productName: '',
      selectedProductOption: null,
      description: '',
      editing: true
    };
    this.selectedOemProducts = [newRow, ...this.selectedOemProducts];
    this.editingProduct = newRow;
    this.cdr.markForCheck();
  }

  editProductRow(prod: any): void {
    if (this.hasActiveEdit) {
      this.utilityService.showWarn(
        this.t('errorMessages.completeCurrentRowFirst', 'Please save or cancel the current item before adding a new one.')
      );
      return;
    }
    if (!prod.id) {
      prod.editing = true;
      this.editingProduct = prod;
      this.selectedOemProducts = [...this.selectedOemProducts];
      this.cdr.markForCheck();
      return;
    }
    const payload = {
      include: {
        product: { select: { id: true, codeValue: true } }
      }
    };

    this.oemService.detailOemProduct(prod.id, payload).subscribe({
      next: (res: any) => {
        const data = res?.data?.data || {};
        prod.productId = data?.productId || null;
        prod.productName = data?.product?.codeValue || '';
        prod.selectedProductOption = data?.product
          ? { ...data.product, id: data.productId }
          : null;
        prod.description = data?.description || '';

        prod.editing = true;
        this.editingProduct = prod;
        this.selectedOemProducts = [...this.selectedOemProducts];
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.utilityService.showError(
          err?.error?.message || this.t('common.productFetchFailed', 'Failed to load product details.')
        );
      }
    });
  }

  saveProductEdit(prod: any): void {
    if (!prod.productId) {
      this.utilityService.showWarn(
        this.t('errorMessages.productRequired', 'Please select a product.')
      );
      return;
    }
    const isDuplicate = this.selectedOemProducts.some(
      (p: any) => p !== prod && p.productId === prod.productId
    );
    if (isDuplicate) {
      this.utilityService.showWarn(
        this.t('errorMessages.productDuplicate', 'Duplicate product is not allowed.')
      );
      return;
    }
    const payload = {
      oemId: this.model.oemId,
      productId: prod.productId,
      description: prod.description || ''
    };

    this.isSaving = true;

    if (!prod.id) {
      this.oemService.addOemProduct(payload).subscribe({
        next: () => {
          this.isSaving = false;
          prod.editing = false;
          this.editingProduct = null;
          this.loadProducts();
        },
        error: () => {
          this.isSaving = false;
          this.cdr.markForCheck();
        }
      });
    } else {
      this.oemService.updateOemProduct(prod.id, payload).subscribe({
        next: () => {
          this.isSaving = false;
          prod.editing = false;
          this.editingProduct = null;
          this.loadProducts();
        },
        error: () => {
          this.isSaving = false;
          this.cdr.markForCheck();
        }
      });
    }
  }

  cancelProductEdit(prod: any): void {
    if (!prod.id) {
      this.selectedOemProducts = this.selectedOemProducts.filter(p => p !== prod);
    } else {
      prod.editing = false;
      this.loadProducts();
    }
    this.editingProduct = null;
    this.selectedOemProducts = [...this.selectedOemProducts];
    this.cdr.markForCheck();
  }

  confirmDeleteProductRow(prod: any): void {
    this.deleteTarget = prod;
    this.showDeleteDialog = true;
  }

  handleDeleteConfirmed(): void {
    if (this.deleteTarget) {
      this.deleteProductRow(this.deleteTarget);
      this.showDeleteDialog = false;
      this.deleteTarget = null;
    }
  }

  handleDeleteCancelled(): void {
    this.showDeleteDialog = false;
    this.deleteTarget = null;
  }

  deleteProductRow(prod: any): void {
    if (prod.id) {
      this.oemService.deleteOemProduct([prod.id]).subscribe({
        next: () => {
          this.selectedOemProducts = this.selectedOemProducts.filter(p => p !== prod);
          this.cdr.markForCheck();
        }
      });
    } else {
      this.selectedOemProducts = this.selectedOemProducts.filter(p => p !== prod);
      this.editingProduct = null;
      this.cdr.markForCheck();
    }
  }

  onProductValueChange(prod: any, productId: any): void {
    prod.productId = productId;
    if (!productId) {
      prod.productName = '';
      prod.selectedProductOption = null;
    }
  }

  onProductSelect(prod: any, option: any): void {
    prod.selectedProductOption = option;
    prod.productName = option?.codeValue || '';
    if (option?.id) {
      prod.productId = option.id;
    }
  }

  onBack(): void {
    this.router.navigate(['/masterData/inventory/oem']);
  }
}
