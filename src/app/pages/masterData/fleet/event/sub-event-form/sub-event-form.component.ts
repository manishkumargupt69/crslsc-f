import { TranslationService } from '@/core/i18n/translation.service';
import { Component, inject, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { FormsModule } from '@angular/forms';
import { environment } from 'src/environment/environment';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { Router } from '@angular/router';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { NavigationDataService } from '@/shared/services/navigation-data.service';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { EventService } from '../event.service';
import { FleetService } from '../../fleet.service';
import { MultiSelectModule } from 'primeng/multiselect';

@Component({
  selector: 'app-sub-event-form',
  standalone: true,
  imports: [CommonModule, DialogModule, DropdownModule, MultiSelectModule, TableModule, ButtonModule, InputTextModule, FormsModule, ConfirmDialogModule],
  templateUrl: './sub-event-form.component.html',
  styleUrl: './sub-event-form.component.scss'
})
export class SubEventFormComponent {
  public isEditMode = false;
  viewOnly = false;

  private commonFunctionService = inject(CommonFunctionService);
  // Centralized API endpoints
  endpoints = {
    searchEvent: 'event/search-event',
    quickCode: 'quick/search-generalCode',
    addSubService: 'subService/add-subService',
    updateSubService: 'subService/update-subService',
    deleteSubService: 'subService/delete-subService',
    addService: 'service/add-service',
  };
  // Typeahead handler for the service dropdown
  onServiceDropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    const endpoint = environment.baseUrls.api + this.endpoints.searchEvent;
    const filterKey = 'nameCode';
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      searchTerm,
      filterKey,
      { sortBy: 'nameCode', sortOrder: 'asc', include: { eventName: true } }
    ).subscribe((response: any) => {
      this.optionsMap['eventId'] = (response?.data?.data || []).map((e: any) => ({
        id: e.id,
        eventName: e.eventName,
        nameCode: e.nameCode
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
  isMobile = false;
  showDeleteDialog: boolean = false;
  deleteTarget: any = null;
  prerequisiteOptions: any[] = [];

  loadPrerequisiteOptions() {
    this.fleetService.getSubEvent({
      sortBy: 'nameCode', sortOrder: 'asc'
    }).subscribe((res: any) => {
      this.prerequisiteOptions = res?.data?.data || [];
    });
  }

  onPrerequisiteDropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    this.fleetService.getSubEvent({
      filters: { nameCode: { contains: searchTerm } },
      sortBy: 'nameCode', sortOrder: 'asc'
    }).subscribe((res: any) => {
      const newOptions = res?.data?.data || [];
      const allSelectedIds = new Set<string>();
      (this.selectedServiceSubServices || []).forEach((sub: any) => {
        (sub.prerequisiteIds || []).forEach((id: string) => allSelectedIds.add(id));
      });
      const currentSelectedOptions = (this.prerequisiteOptions || []).filter((opt: any) => allSelectedIds.has(opt.id));
      const optionMap = new Map<string, any>();
      currentSelectedOptions.forEach((opt: any) => optionMap.set(opt.id, opt));
      newOptions.forEach((opt: any) => optionMap.set(opt.id, opt));
      this.prerequisiteOptions = Array.from(optionMap.values());
    });
  }

  getPrerequisiteNames(ids: string[]): string {
    if (!ids || !ids.length) return '';
    return this.prerequisiteOptions
      .filter(opt => ids.includes(opt.id))
      .map(opt => opt.nameCode)
      .join(', ');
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
  mainFormErrorMessage: string = '';
  private router = inject(Router);
  private navigationDataService = inject(NavigationDataService);

  goBack() {
    this.router.navigate(['/master/config/service']);
  }
  errorMessage: string = '';
  private utilityService = inject(UtilityService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  selectedServiceSubServices: any[] = [];
  subEventOptions: any[] = [];
  private fleetService = inject(FleetService);
  private eventService = inject(EventService);
  // For sub event dropdown filter
  onSubEventDropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    const endpoint = `${environment.baseUrls.api}${this.endpoints.quickCode}`;
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      searchTerm,
      'codeValue',
      { filters: { codeType: 'SubEventName' }, sortBy: 'codeValue', sortOrder: 'asc' }
    ).subscribe((res: any) => {
      this.subEventOptions = res?.data?.data || [];
    });
  }

  // Helper to get sub event name from item or id
  getSubEventName(sub: any): string {
    if (sub?.subEventName) return sub.subEventName;
    const id = typeof sub === 'string' ? sub : sub?.subEventNameId;
    const found = this.subEventOptions.find(opt => opt.id === id);
    return found ? found.codeValue : '';
  }
  editingSubService: any = null;
  private http = inject(HttpClient);

  fields: any[] = [
    { name: 'eventId', label: 'Event', config: { type: 'select', validations: { required: true }, optionLabel: 'eventName', optionValue: 'id' }, placeholder: 'Select event' },
    {
      name: 'subServices',
      label: 'Sub Services',
      config: {
        type: 'tabular',
        tabular: {
          columns: [
            { name: 'subServiceName', label: 'Sub Service Name', type: 'text', placeholder: 'Enter sub service name', validations: { required: true } },
            { name: 'description', label: 'Description', type: 'text', placeholder: 'Enter description' }
          ]
        }
      }
    }
  ];

  optionsMap: { [key: string]: any[] } = {
    eventId: [],
    subServices: []
  };
  model: any = { eventId: '', subServices: [] };
  loading = true;
  editingRow: any = null;
  showAddServiceDialog = false;
  quickCodeOptions: any[] = [];
  selectedQuickCode: any = null;
  newServiceDescription: string = '';

  ngOnInit(): void {
    // Detect viewOnly mode from navigation state
    const nav = window.history.state;
    if (nav && nav.viewOnly) {
      this.viewOnly = true;
    }
    // Prefill form if data is passed via router state
    const navRow = nav?.row;
    const formData = this.navigationDataService.getData() || navRow?.SubService?.[0] || (navRow ? { eventId: navRow.id } : null);
    if (formData) {
      this.model = { ...this.model, ...formData };
      if (this.model.eventId) {
        this.isEditMode = true;
      }
    }

    this.checkMobile();
    window.addEventListener('resize', this.checkMobile.bind(this));
    this.loadServiceOptions();
    this.loadPrerequisiteOptions();

    // If passed via navigation state row with subEvents, patch directly
    if (navRow && Array.isArray(navRow.subEvents)) {
      this.loadSubEventOptions();
      this.patchSubEventsData(navRow.subEvents);
    } else if (this.model.eventId) {
      this.fetchAndPatchSubEvents(this.model.eventId);
    }

    if (!this.model.subServices || this.model.subServices.length === 0) {
      this.model.subServices = [this.getEmptySubServiceRow()];
    }
  }

  patchSubEventsData(subEvents: any[]) {
    this.selectedServiceSubServices = (subEvents || []).map((s: any) => {
      const prereqList = s.prerequisite || s.asPrerequisite || [];
      const prerequisiteIds = prereqList.map((p: any) => p.prerequisiteId || p.prerequisite?.id || p.subEvent?.id).filter(Boolean);
      return {
        id: s.id,
        subEventNameId: s.subEventNameId,
        subEventName: s.subEventName?.codeValue || s.nameCode || '',
        prerequisiteIds: prerequisiteIds,
        editing: false
      };
    });
  }

  fetchAndPatchSubEvents(eventId: string) {
    if (!eventId) return;
    // Always load all sub event options first
    const quickCodePayload = {
      filters: { codeType: 'SubEventName' },
      sortBy: 'codeValue',
      sortOrder: 'asc'
    };
    this.http.post(environment.baseUrls.api + this.endpoints.quickCode, quickCodePayload).subscribe((quickCodeRes: any) => {
      this.subEventOptions = quickCodeRes?.data?.data || [];
      // Now fetch selected sub events for this event
      const payload = {
        filters: { eventId },
        include: {
          subEventName: { select: { codeValue: true } },
          prerequisite: { include: { prerequisite: { select: { nameCode: true, id: true } } } },
          asPrerequisite: { select: { id: true, subEvent: { select: { nameCode: true, id: true } } } }
        },
      };
      this.fleetService.getSubEvent(payload).subscribe((response: any) => {
        const subEvents = response?.data?.data || [];
        this.patchSubEventsData(subEvents);
      });
    });
  }

  checkMobile() {
    this.isMobile = window.innerWidth <= 768;
  }

  loadServiceOptions() {
    // Use real API base URL from environment
    const url = environment.baseUrls.api + this.endpoints.searchEvent;
    const payload = { include: { eventName: true }, sortBy: 'nameCode', sortOrder: 'asc' };
    this.http.post(url, payload).subscribe((response: any) => {
      this.optionsMap['eventId'] = (response?.data?.data || []).map((e: any) => ({
        id: e.id,
        eventName: e.eventName,
        nameCode: e.nameCode
      }));
      this.loading = false;
    });
  }

  onServiceChange() {
    this.editingSubService = null;
    if (this.model.eventId) {
      this.fetchAndPatchSubEvents(this.model.eventId);
    } else {
      this.selectedServiceSubServices = [];
    }
  }

  getFilteredPrerequisiteOptions(sub: any): any[] {
    return this.prerequisiteOptions.filter(opt => opt.subEventNameId !== sub.subEventNameId);
  }

  onSubEventRowChange(sub: any) {
    if (sub.prerequisiteIds?.length) {
      sub.prerequisiteIds = sub.prerequisiteIds.filter((id: string) => id !== sub.subEventNameId);
    }
  }

  addNewSubServiceRow() {
    // Validation: Only add new row if previous row is filled
    if (this.selectedServiceSubServices.length > 0) {
      const last = this.selectedServiceSubServices[this.selectedServiceSubServices.length - 1];
      if (!last.subEventNameId) {
        this.utilityService.showWarn(
          this.t('errorMessages.selectSubEvent', 'Please select a sub event in the current row before adding a new one.')
        );
        return;
      }
    }
    this.selectedServiceSubServices.push({ subEventNameId: '', prerequisiteIds: [], editing: true }); this.editingSubService = this.selectedServiceSubServices[this.selectedServiceSubServices.length - 1];
    // Load options for dropdown
    this.loadSubEventOptions();
  }

  editSubServiceRow(sub: any) {
    sub.editing = true;
    this.editingSubService = sub;
    this.loadSubEventOptions();
  }

  saveSubServiceEdit(sub: any) {
    if (!sub.subEventNameId) {
      this.utilityService.showWarn(
        this.t('errorMessages.selectSubEvent', 'Please select a sub event.')
      );
      return;
    }
    // Check for duplicate subEventNameId in other rows
    const isDuplicate = this.selectedServiceSubServices.some((s: any) => s !== sub && s.subEventNameId === sub.subEventNameId);
    if (isDuplicate) {
      this.utilityService.showWarn(
        this.t('errorMessages.duplicateSubEvent', 'Duplicate sub event is not allowed.')
      );
      return;
    }
    if (!sub.id) {
      // New sub event, call PartyService
      const payload = {
        subEventNameId: sub.subEventNameId,
        prerequisiteIds: sub.prerequisiteIds || [],
        eventId: this.model.eventId
      };
      this.eventService.addSubEvent(payload).subscribe((response: any) => {
        if (response?.data?.id) {
          sub.id = response.data.id;
        }
        sub.editing = false;
        this.editingSubService = null;
        this.utilityService.showSuccess(response?.message);
      });
    } else {
      // Existing sub event, call update API
      const payload = {
        subEventNameId: sub.subEventNameId,
        prerequisiteIds: sub.prerequisiteIds || [],
        eventId: this.model.eventId
      };
      this.eventService.updateSubEvent(sub.id, payload).subscribe((response: any) => {
        sub.editing = false;
        this.editingSubService = null;
        this.utilityService.showSuccess(response?.message);
      });
    }
  }

  cancelSubServiceEdit(sub: any) {
    if (!sub.id) {
      // Remove if it's a new row
      this.selectedServiceSubServices = this.selectedServiceSubServices.filter(s => s !== sub);
    } else {
      sub.editing = false;
    }
    this.editingSubService = null;
    // Also remove unsaved row from model.subServices if present
    if (this.model?.subServices) {
      this.model.subServices = this.model.subServices.filter((s: any) => s !== sub || s.id);
    }
  }

  deleteSubServiceRow(sub: any) {
    if (sub.id) {
      this.fleetService.deleteSubEvent([sub.id]).subscribe(() => {
        this.selectedServiceSubServices = this.selectedServiceSubServices.filter(s => s !== sub);
      });
    } else {
      this.selectedServiceSubServices = this.selectedServiceSubServices.filter(s => s !== sub);
    }
  }
  loadSubEventOptions() {
    const payload = {
      filters: { codeType: 'SubEventName' },
      sortBy: 'codeValue',
      sortOrder: 'asc'
    };
    this.http.post(environment.baseUrls.api + this.endpoints.quickCode, payload).subscribe((response: any) => {
      this.subEventOptions = response?.data?.data || [];
    });
  }

  getEmptySubServiceRow(): any {
    return { subServiceName: '', description: '', editing: true };
  }

  addSubService() {
    this.model.subServices.push(this.getEmptySubServiceRow());
    this.editingRow = this.model.subServices[this.model.subServices.length - 1];
  }

  editSubService(row: any) {
    row.editing = true;
    this.editingRow = row;
  }

  saveSubService(row: any) {
    row.editing = false;
    this.editingRow = null;
  }

  deleteSubService(row: any) {
    this.model.subServices = this.model.subServices.filter((s: any) => s !== row);
  }

  onCancel() {
    // TODO: Emit close event to parent
  }

  onSubmit() {
    // TODO: Implement submit logic with direct HTTP call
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
      next: (response: any) => {
        this.closeAddServiceDialog();
        this.errorMessage = '';
        this.utilityService.showSuccess(response?.message);
        this.loadServiceOptions(); // Reload the service options so the new service appears
      },
      error: (err) => {
        this.errorMessage = err?.message;
      }
    });
  }

}




