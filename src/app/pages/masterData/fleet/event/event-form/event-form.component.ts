import { TranslationService } from '@/core/i18n/translation.service';
import { Component, OnInit, inject } from '@angular/core';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { ConfigService } from '@/pages/master/config/config.service';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environment/environment';
import { CommonFunctionService } from 'src/app/shared/services/common-function.service';
import { CheckboxModule } from 'primeng/checkbox';
import { MultiSelectModule } from 'primeng/multiselect';
import { FormConfigService } from '@/pages/master/config/form-config/form-config.service';
import { EventService } from '../event.service';
import { FleetService } from '../../fleet.service';
import { GlobalService } from '@/pages/masterData/global/global.service';

@Component({
  selector: 'app-event-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, InputTextModule, MultiSelectModule, ButtonModule, DropdownModule, CheckboxModule],
  templateUrl: './event-form.component.html',
  styleUrl: './event-form.component.scss'
})

export class EventFormComponent {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private utilityService = new UtilityService();
  editForm!: FormGroup;
  eventsOptions: any[] = [];
  prerequisiteOptions: any[] = [];
  questionnaireOptions: any[] = [];
  docOptions: any[] = [];
  addEditType: 'Save' | 'Update' = 'Save';
  tabularFieldData: { [key: string]: any[] } = {};
  isReadOnly = false;
  endpoints = {
    quickCode: 'quick/search-generalCode',
    event: 'event/search-event'
  };

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private configService: ConfigService,
    private http: HttpClient,
    private commonFunctionService: CommonFunctionService,
    private eventService: EventService,
    private fleetService: FleetService,
    private FormConfigService: FormConfigService,
    private quickService: GlobalService
  ) { }

  ngOnInit(): void {
    this.editForm = this.fb.group({
      documentTypeId: [null, Validators.required],
      eventNameId: [null, Validators.required],
      questionnaireId: [null],
      prerequisiteIds: [[]],
      description: ['', Validators.required]
    });
    const state = window.history.state;
    if (state && state.row) {
      this.addEditType = 'Update';
      // If editing, fetch detail and patch form
      this.eventService.detailEvent(state.row.id, {
        include: {
          eventName: { select: { id: true, codeValue: true } },
          documentType: { select: { id: true, codeValue: true } },
          prerequisite: { include: {prerequisite:{select:{id:true,nameCode:true}}, event: { select: { id: true, nameCode: true } } } },
          questionnaire: { select: { id: true, heading: true } }
        }
      }).subscribe((res: any) => {
        const data = res?.data?.data || {};
        const prerequisiteIds = (data.prerequisite || []).map((p: any) => p.prerequisiteId);

        const detailPrereqs = (data.prerequisite || []).map((p: any) => ({
          value: p.prerequisiteId,
          label: p.prerequisite?.nameCode
        })).filter((item: any) => item.value && item.label);

        const optionMap = new Map<string, any>();
        (this.prerequisiteOptions || []).forEach((opt: any) => optionMap.set(opt.value, opt));
        detailPrereqs.forEach((opt: any) => optionMap.set(opt.value, opt));
        this.prerequisiteOptions = Array.from(optionMap.values());

        this.editForm.patchValue({
          documentTypeId: data.documentType?.id || null,
          eventNameId: data.eventName?.id || null,
          questionnaireId: data.questionnaire?.id || null,
          prerequisiteIds: prerequisiteIds || [],
          description: data.description || ''
        });
      });
    } else {
      this.addEditType = 'Save';
    }
    if (state && state.viewOnly) {
      this.isReadOnly = true;
      this.editForm.disable({ emitEvent: false });
    }
    this.loadEventNameOptions();
    this.loadDocTypeOptions();
    this.loadQuestionnaireOptions();
    this.loadPrerequisiteOptions();
  }


  onSubmit() {
    if (this.editForm.valid) {
      this.onUpdateTripsheet();
    }
  }

  onCancel() {
    this.router.navigate(['/masterData/fleet/event']);
  }

  onUpdateTripsheet() {
    if (this.editForm.valid) {
      const id = window?.history?.state?.row?.id;
      const data = {
        documentTypeId: this.editForm.value.documentTypeId,
        eventNameId: this.editForm.value.eventNameId,
        prerequisiteIds: this.editForm.value.prerequisiteIds,
        questionnaireId: this.editForm.value.questionnaireId,
        description: this.editForm.value.description
      };
      if (id) {
        this.eventService.updateEvent(id, data).subscribe({
          next: () => {
            this.router.navigate(['/masterData/fleet/event']);
          }
        });
      } else {
        this.eventService.addEvent(data).subscribe({
          next: (res: any) => {
            this.utilityService.showSuccess(res?.message);
            this.router.navigate(['/masterData/fleet/event']);
          }
        });
      }
    }
  }

  loadEventNameOptions() {
    this.quickService.getQuickCode({
      filters: { codeType: 'EventName' },
      sortBy: 'codeValue', sortOrder: 'asc'
    }).subscribe((res: any) => {
      const fetched = (res?.data?.data || []).map((item: any) => ({
        label: item.codeValue,
        value: item.id
      }));
      const selectedId = this.editForm?.get('eventNameId')?.value;
      const selectedOpt = (this.eventsOptions || []).find((opt: any) => opt.value === selectedId);
      const optionMap = new Map<string, any>();
      if (selectedOpt) optionMap.set(selectedOpt.value, selectedOpt);
      fetched.forEach((opt: any) => optionMap.set(opt.value, opt));
      this.eventsOptions = Array.from(optionMap.values());
    });
  }

  loadQuestionnaireOptions() {
    this.FormConfigService.search({
      sortBy: 'heading', sortOrder: 'asc'
    }).subscribe((res: any) => {
      const fetched = (res?.data?.data || []).map((item: any) => ({
        label: item.heading,
        value: item.id
      }));
      const selectedId = this.editForm?.get('questionnaireId')?.value;
      const selectedOpt = (this.questionnaireOptions || []).find((opt: any) => opt.value === selectedId);
      const optionMap = new Map<string, any>();
      if (selectedOpt) optionMap.set(selectedOpt.value, selectedOpt);
      fetched.forEach((opt: any) => optionMap.set(opt.value, opt));
      this.questionnaireOptions = Array.from(optionMap.values());
    });
  }

  loadPrerequisiteOptions() {
    this.fleetService.getEvent({
      sortBy: 'nameCode', sortOrder: 'asc'
    }).subscribe((res: any) => {
      const fetched = (res?.data?.data || []).map((item: any) => ({
        label: item.nameCode,
        value: item.id
      }));

      const selectedIds: string[] = this.editForm?.get('prerequisiteIds')?.value || [];
      const currentSelectedOptions = (this.prerequisiteOptions || []).filter((opt: any) =>
        selectedIds.includes(opt.value)
      );

      const optionMap = new Map<string, any>();
      currentSelectedOptions.forEach((opt: any) => optionMap.set(opt.value, opt));
      fetched.forEach((opt: any) => optionMap.set(opt.value, opt));

      this.prerequisiteOptions = Array.from(optionMap.values());
    });
  }

  loadDocTypeOptions() {
    this.quickService.getQuickCode({
      filters: { codeType: 'DocumentType' },
      sortBy: 'codeValue', sortOrder: 'asc'
    }).subscribe((res: any) => {
      const fetched = (res?.data?.data || []).map((item: any) => ({
        label: item.codeValue,
        value: item.id
      }));
      const selectedId = this.editForm?.get('documentTypeId')?.value;
      const selectedOpt = (this.docOptions || []).find((opt: any) => opt.value === selectedId);
      const optionMap = new Map<string, any>();
      if (selectedOpt) optionMap.set(selectedOpt.value, selectedOpt);
      fetched.forEach((opt: any) => optionMap.set(opt.value, opt));
      this.docOptions = Array.from(optionMap.values());
    });
  }

  onEventNameDropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    const endpoint = `${environment.baseUrls.api}${this.endpoints.quickCode}`;
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      searchTerm,
      'codeValue',
      { filters: { codeType: 'EventName' }, sortBy: 'codeValue', sortOrder: 'asc' }
    ).subscribe((res: any) => {
      const arr = res?.data?.data || [];
      const newOptions = arr.map((s: any) => ({
        value: s.id,
        label: s.codeValue,
      }));
      const selectedId = this.editForm?.get('eventNameId')?.value;
      const selectedOpt = (this.eventsOptions || []).find((opt: any) => opt.value === selectedId);
      const optionMap = new Map<string, any>();
      if (selectedOpt) optionMap.set(selectedOpt.value, selectedOpt);
      newOptions.forEach((opt: any) => optionMap.set(opt.value, opt));
      this.eventsOptions = Array.from(optionMap.values());
    });
  }

  onDocTypeDropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    const endpoint = `${environment.baseUrls.api}${this.endpoints.quickCode}`;
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      searchTerm,
      'codeValue',
      { filters: { codeType: 'DocumentType' }, sortBy: 'codeValue', sortOrder: 'asc' }
    ).subscribe((res: any) => {
      const arr = res?.data?.data || [];
      const newOptions = arr.map((s: any) => ({
        value: s.id,
        label: s.codeValue,
      }));
      const selectedId = this.editForm?.get('documentTypeId')?.value;
      const selectedOpt = (this.docOptions || []).find((opt: any) => opt.value === selectedId);
      const optionMap = new Map<string, any>();
      if (selectedOpt) optionMap.set(selectedOpt.value, selectedOpt);
      newOptions.forEach((opt: any) => optionMap.set(opt.value, opt));
      this.docOptions = Array.from(optionMap.values());
    });
  }

  onQuestionnaireDropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    const endpoint = `${environment.baseUrls.api}${this.endpoints.event}`;
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      searchTerm,
      'heading',
      { sortBy: 'heading', sortOrder: 'asc' }
    ).subscribe((res: any) => {
      const arr = res?.data?.data || [];
      const newOptions = arr.map((s: any) => ({
        value: s.id,
        label: s.heading,
      }));
      const selectedId = this.editForm?.get('questionnaireId')?.value;
      const selectedOpt = (this.questionnaireOptions || []).find((opt: any) => opt.value === selectedId);
      const optionMap = new Map<string, any>();
      if (selectedOpt) optionMap.set(selectedOpt.value, selectedOpt);
      newOptions.forEach((opt: any) => optionMap.set(opt.value, opt));
      this.questionnaireOptions = Array.from(optionMap.values());
    });
  }

  onPrerequisiteDropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    const endpoint = `${environment.baseUrls.api}${this.endpoints.event}`;
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      searchTerm,
      'nameCode',
      { sortBy: 'nameCode', sortOrder: 'asc' }
    ).subscribe((res: any) => {
      const arr = res?.data?.data || [];
      const newOptions = arr.map((s: any) => ({
        value: s.id,
        label: s.nameCode,
      }));

      const selectedIds: string[] = this.editForm?.get('prerequisiteIds')?.value || [];
      const currentSelectedOptions = (this.prerequisiteOptions || []).filter((opt: any) =>
        selectedIds.includes(opt.value)
      );

      const optionMap = new Map<string, any>();
      currentSelectedOptions.forEach((opt: any) => optionMap.set(opt.value, opt));
      newOptions.forEach((opt: any) => optionMap.set(opt.value, opt));

      this.prerequisiteOptions = Array.from(optionMap.values());
    });
  }
}




