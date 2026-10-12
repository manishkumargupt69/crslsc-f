import { Component, inject, OnInit, AfterViewInit, ChangeDetectorRef, ViewChild, ViewEncapsulation, TemplateRef } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TooltipModule } from 'primeng/tooltip';
import { FormsModule } from '@angular/forms';
import { environment } from 'src/environment/environment';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { Router } from '@angular/router';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { NavigationDataService } from '@/shared/services/navigation-data.service';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';
import { TranslationService } from '@/core/i18n/translation.service';
import { ITEM_ENDPOINTS } from '@/apiEndPoint';

@Component({
  selector: 'app-service-master-form',
  standalone: true,
  imports: [
    CommonModule,
    DialogModule,
    DropdownModule,
    ButtonModule,
    InputTextModule,
    TooltipModule,
    FormsModule,
    ConfirmDialogModule,
    LazyDropdownComponent,
    SortableFilterTableComponent
  ],
  templateUrl: './service-master-form.component.html',
  styleUrl: './service-master-form.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class ServiceMasterFormComponent implements OnInit, AfterViewInit {
  private cdr = inject(ChangeDetectorRef);
  private utilityService = inject(UtilityService);
  private commonFunctionService = inject(CommonFunctionService);
  private router = inject(Router);
  private navigationDataService = inject(NavigationDataService);
  private http = inject(HttpClient);
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  @ViewChild('sortableTable') sortableTable!: SortableFilterTableComponent;
  @ViewChild('lineNoCol', { static: false }) lineNoCol!: TemplateRef<any>;
  @ViewChild('nameCol', { static: false }) nameCol!: TemplateRef<any>;
  @ViewChild('descCol', { static: false }) descCol!: TemplateRef<any>;
  @ViewChild('actionCol', { static: false }) actionCol!: TemplateRef<any>;
  @ViewChild('nameHeader', { static: false }) nameHeader!: TemplateRef<any>;

  cellTemplatesMap: { [key: string]: TemplateRef<any> } = {};
  headerTemplatesMap: { [key: string]: TemplateRef<any> } = {};
  tableColumns: SortableFilterColumn[] = [];

  public isEditMode = false;
  viewOnly = false;
  subServiceNameOptions: any[] = [];
  readonly subServiceNameEndpoint = ITEM_ENDPOINTS.GET_ALL;
  readonly subServiceNamePayload = {
    filters: { goodsService: { codeValue: 'Services' } },
    select: { nameCode: true, id: true, description: true },
    sortBy: 'nameCode',
    sortOrder: 'asc'
  };

  endpoints = {
    searchService: 'service/search-service',
    searchItems: 'item/search-item',
    quickCode: 'quick/search-generalCode',
    addSubService: 'subService/add-subService',
    updateSubService: 'subService/update-subService',
    deleteSubService: 'subService/delete-subService',
    addService: 'service/add-service',
  };

  isMobile = false;
  showDeleteDialog: boolean = false;
  deleteTarget: any = null;
  mainFormErrorMessage: string = '';
  errorMessage: string = '';
  selectedServiceSubServices: any[] = [];
  editingSubService: any = null;
  isSaving = false;

  optionsMap: { [key: string]: any[] } = {
    serviceId: [],
    subServices: []
  };
  model: any = { serviceId: '', subServices: [] };
  loading = true;
  showAddServiceDialog = false;
  quickCodeOptions: any[] = [];
  selectedQuickCode: any = null;
  newServiceDescription: string = '';

  get hasActiveEdit(): boolean {
    return !!this.editingSubService || this.selectedServiceSubServices.some((s: any) => s.editing || !s.id);
  }

  ngOnInit(): void {
    this.initColumns();
    const nav = window.history.state;
    if (nav && nav.viewOnly) {
      this.viewOnly = true;
    }

    const formData = this.navigationDataService.getData() || nav?.row?.SubService?.[0] || { serviceMasterId: nav?.row?.id };
    if (formData) {
      this.model = { ...this.model, ...formData };
      if (formData.serviceMasterId) {
        this.model.serviceId = formData.serviceMasterId;
        this.model.serviceNameId = nav?.row?.serviceNameId;
        this.isEditMode = true;
      }
      if (formData.subServices) {
        this.selectedServiceSubServices = formData.subServices.map((s: any) => ({ ...s, editing: false }));
      }
    }
    this.checkMobile();
    window.addEventListener('resize', this.checkMobile.bind(this));
    this.loadServiceOptions();
  }

  ngAfterViewInit(): void {
    this.cellTemplatesMap = {
      lineNo: this.lineNoCol,
      subServiceNameId: this.nameCol,
      description: this.descCol
    };
    this.headerTemplatesMap = {
      subServiceNameId: this.nameHeader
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
        key: 'subServiceNameId',
        header: this.t('label.subServiceName', 'Sub Service Name'),
        sortable: true,
        filterable: true,
        minWidth: '16rem',
        getValue: (row: any) => row.name || ''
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

  loadServiceOptions() {
    const url = environment.baseUrls.api + this.endpoints.searchService;
    const payload = {
      filters: { id: this.model.serviceId },
      include: { serviceName: true, SubService: true },
      sortBy: 'nameCode',
      sortOrder: 'asc'
    };
    this.http.post(url, payload).subscribe((response: any) => {
      this.optionsMap['serviceId'] = (response?.data?.data || []).map((s: any) => ({
        id: s.id,
        serviceName: s.serviceName,
        SubService: s.SubService || []
      }));
      this.loading = false;
      if (this.model.serviceId) {
        this.onServiceChange();
      }
    });
  }

  onServiceDropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    const endpoint = environment.baseUrls.api + this.endpoints.searchService;
    const filterKey = 'nameCode';
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      searchTerm,
      filterKey,
      { sortBy: 'nameCode', filters: { id: this.model.serviceId }, sortOrder: 'asc', include: { serviceName: true, SubService: true } }
    ).subscribe((response: any) => {
      this.optionsMap['serviceId'] = (response?.data?.data || []).map((s: any) => ({
        id: s.id,
        serviceName: s.serviceName,
        SubService: s.SubService || []
      }));
    });
  }

  onQuickCodeDropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    const endpoint = environment.baseUrls.api + this.endpoints.quickCode;
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      searchTerm,
      'codeValue',
      { filters: { codeType: 'ServiceName' }, sortBy: 'codeValue', sortOrder: 'asc' }
    ).subscribe((response: any) => {
      this.quickCodeOptions = response?.data?.data || [];
    });
  }

  onServiceChange() {
    const selected = this.optionsMap['serviceId'].find((s: any) => s.id === this.model.serviceId);
    if (selected && selected.SubService) {
      this.selectedServiceSubServices = selected.SubService.map((sub: any) => ({ ...sub, editing: false }));
    } else {
      this.selectedServiceSubServices = [];
    }
    this.editingSubService = null;
    this.cdr.markForCheck();
  }

  addNewSubServiceRow() {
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
      subServiceNameId: '',
      name: '',
      description: '',
      editing: true
    };
    this.selectedServiceSubServices = [newRow, ...this.selectedServiceSubServices];
    this.editingSubService = newRow;
    this.cdr.markForCheck();
  }

  onSubServiceNameOptionSelect(sub: any, option: any) {
    const selectedId = option?.id;
    if (this.model.serviceNameId === selectedId) {
      this.utilityService.showWarn(
        this.t('errorMessages.sameServiceSubService', 'Service and subservice cannot be the same.')
      );
      setTimeout(() => {
        sub.subServiceNameId = '';
        sub.name = '';
        sub.description = '';
        this.cdr.detectChanges();
      }, 1);
      return;
    }
    const isDuplicate = this.selectedServiceSubServices.some(
      (s: any) => s !== sub && s.subServiceNameId && s.subServiceNameId === selectedId
    );
    if (isDuplicate) {
      this.utilityService.showWarn(
        this.t('errorMessages.duplicateSubService', 'Duplicate subservice not allowed.')
      );
      setTimeout(() => {
        sub.subServiceNameId = '';
        sub.name = '';
        sub.description = '';
        this.cdr.detectChanges();
      }, 1);
      return;
    }
    sub.subServiceNameId = selectedId;
    sub.name = option?.nameCode || '';
    sub.description = option?.description || '';
    this.cdr.detectChanges();
  }

  editSubServiceRow(sub: any) {
    if (this.hasActiveEdit) {
      this.utilityService.showWarn(
        this.t('errorMessages.completeCurrentRowFirst', 'Please save or cancel the current item before adding a new one.')
      );
      return;
    }
    sub.editing = true;
    this.editingSubService = sub;
    this.selectedServiceSubServices = [...this.selectedServiceSubServices];
    this.cdr.markForCheck();
  }

  saveSubServiceEdit(sub: any) {
    if (!sub.subServiceNameId) {
      this.utilityService.showWarn(
        this.t('errorMessages.subServiceRequired', 'Sub service selection is required.')
      );
      return;
    }
    const nameToCheck = sub.subServiceNameId;
    const isDuplicate = this.selectedServiceSubServices.some(
      (s: any) => s !== sub && s.subServiceNameId && s.subServiceNameId === nameToCheck
    );
    if (isDuplicate) {
      this.utilityService.showWarn(
        this.t('errorMessages.duplicateSubService', 'Duplicate subservice not allowed.')
      );
      return;
    }

    this.isSaving = true;
    const payload = {
      subServiceNameId: sub.subServiceNameId,
      description: sub.description || '',
      name: sub.name || '',
      serviceMasterId: this.model.serviceId
    };

    if (!sub.id) {
      const url = environment.baseUrls.api + this.endpoints.addSubService;
      this.http.post(url, payload).subscribe({
        next: (response: any) => {
          this.isSaving = false;
          if (response?.data?.id) {
            sub.id = response.data.id;
          }
          sub.editing = false;
          this.editingSubService = null;
          this.utilityService.showSuccess(
            response?.message || this.t('common.subServiceAdded', 'Subservice added successfully.')
          );
          this.loadServiceOptions();
        },
        error: (err: any) => {
          this.isSaving = false;
          this.utilityService.showError(
            err?.error?.message || this.t('errorMessages.saveFailed', 'Failed to add subservice.')
          );
          this.cdr.markForCheck();
        }
      });
    } else {
      const url = environment.baseUrls.api + `${this.endpoints.updateSubService}/${sub.id}`;
      this.http.put(url, payload).subscribe({
        next: (response: any) => {
          this.isSaving = false;
          sub.editing = false;
          this.editingSubService = null;
          this.utilityService.showSuccess(
            response?.message || this.t('common.subServiceUpdated', 'Subservice updated successfully.')
          );
          this.loadServiceOptions();
        },
        error: (err: any) => {
          this.isSaving = false;
          this.utilityService.showError(
            err?.error?.message || this.t('errorMessages.updateFailed', 'Failed to update subservice.')
          );
          this.cdr.markForCheck();
        }
      });
    }
  }

  cancelSubServiceEdit(sub: any) {
    if (!sub.id) {
      this.selectedServiceSubServices = this.selectedServiceSubServices.filter(s => s !== sub);
    } else {
      sub.editing = false;
      this.loadServiceOptions();
    }
    this.editingSubService = null;
    this.selectedServiceSubServices = [...this.selectedServiceSubServices];
    this.cdr.markForCheck();
  }

  confirmDeleteSubServiceRow(sub: any): void {
    this.deleteTarget = sub;
    this.showDeleteDialog = true;
  }

  handleDeleteConfirmed(): void {
    if (this.deleteTarget) {
      this.deleteSubServiceRow(this.deleteTarget);
      this.showDeleteDialog = false;
      this.deleteTarget = null;
    }
  }

  handleDeleteCancelled(): void {
    this.showDeleteDialog = false;
    this.deleteTarget = null;
  }

  deleteSubServiceRow(sub: any) {
    if (sub.id) {
      const url = environment.baseUrls.api + `${this.endpoints.deleteSubService}/${sub.id}`;
      this.http.delete(url).subscribe({
        next: (response: any) => {
          this.utilityService.showSuccess(
            response?.message || this.t('common.subServiceDeleted', 'Subservice deleted successfully.')
          );
          this.selectedServiceSubServices = this.selectedServiceSubServices.filter(s => s !== sub);
          this.loadServiceOptions();
        },
        error: (err: any) => {
          this.utilityService.showError(
            err?.error?.message || this.t('errorMessages.deleteFailed', 'Failed to delete subservice.')
          );
          this.cdr.markForCheck();
        }
      });
    } else {
      this.selectedServiceSubServices = this.selectedServiceSubServices.filter(s => s !== sub);
      this.editingSubService = null;
      this.cdr.markForCheck();
    }
  }

  goBack() {
    this.router.navigate(['/master/config/service']);
  }

  openAddServiceDialog() {
    this.showAddServiceDialog = true;
    this.loadQuickCodeOptions();
  }

  closeAddServiceDialog() {
    this.showAddServiceDialog = false;
    this.errorMessage = '';
    this.selectedQuickCode = null;
    this.newServiceDescription = '';
  }

  loadQuickCodeOptions() {
    const url = environment.baseUrls.api + this.endpoints.quickCode;
    const payload = { filters: { codeType: 'ServiceName' }, sortBy: 'codeValue', sortOrder: 'asc' };
    this.http.post(url, payload).subscribe((response: any) => {
      this.quickCodeOptions = response?.data?.data || [];
    });
  }

  saveNewService() {
    const url = environment.baseUrls.api + this.endpoints.addService;
    const payload = {
      serviceNameId: this.selectedQuickCode,
      description: this.newServiceDescription
    };
    this.http.post(url, payload).subscribe({
      next: () => {
        this.closeAddServiceDialog();
        this.errorMessage = '';
        this.utilityService.showSuccess(
          this.t('common.serviceAdded', 'Service added successfully.')
        );
        this.loadServiceOptions();
      },
      error: (err) => {
        this.errorMessage = err?.error?.message || this.t('common.serviceAddFailed', 'Failed to add service.');
      }
    });
  }
}
