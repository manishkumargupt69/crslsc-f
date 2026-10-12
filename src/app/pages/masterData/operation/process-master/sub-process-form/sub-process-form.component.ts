import { TranslationService } from '@/core/i18n/translation.service';
import { Component, inject, ViewChild } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { Table, TableModule, TablePageEvent } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { FormsModule } from '@angular/forms';
import { environment } from 'src/environment/environment';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { Router } from '@angular/router';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { NavigationDataService } from '@/shared/services/navigation-data.service';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ProcessService } from '@/pages/masterData/operation/process-master/process.service'
import { OperationService } from '../../operation.service';

@Component({
  selector: 'app-sub-process-form',
  standalone: true,
  imports: [CommonModule, DialogModule, DropdownModule, TableModule, ButtonModule, InputTextModule, FormsModule, ConfirmDialogModule],
  templateUrl: './sub-process-form.component.html',
  styleUrl: './sub-process-form.component.scss'
})
export class SubProcessFormComponent {
  @ViewChild('dataTable') dataTable!: Table;

  public isEditMode = false;
  viewOnly = false;

  private commonFunctionService = inject(CommonFunctionService);
  private processService = inject(ProcessService);
  private operationService = inject(OperationService)

  // Typeahead handler for the process dropdown
  onProcessDropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    const payload = { sortBy: 'nameCode', sortOrder: 'asc', filters: { nameCode: searchTerm } };
    this.operationService.getProcess(payload).subscribe((response: any) => {
      this.optionsMap['processId'] = (response?.data?.data || []).map((p: any) => ({
        id: p.id,
        nameCode: p.nameCode,
        SubProcess: p.SubProcess || []
      }));
    });
  }

  isMobile = false;
  showDeleteDialog: boolean = false;
  deleteTarget: any = null;

  confirmDeleteSubProcessRow(sub: any): void {
    this.deleteTarget = sub;
    this.showDeleteDialog = true;
  }

  handleDeleteConfirmed(): void {
    if (this.deleteTarget) {
      this.deleteSubProcessRow(this.deleteTarget);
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
  selectedProcessSubProcesses: any[] = [];
  editingSubProcess: any = null;
  private http = inject(HttpClient);

  fields: any[] = [
    { name: 'processId', label: 'Process', config: { type: 'select', validations: { required: true }, optionLabel: 'nameCode', optionValue: 'id' }, placeholder: 'Select process' },
    {
      name: 'subProcesses',
      label: 'Sub Processes',
      config: {
        type: 'tabular',
        tabular: {
          columns: [
            { name: 'subProcessName', label: 'Sub Process Name', type: 'text', placeholder: 'Enter sub process name', validations: { required: true } },
            { name: 'description', label: 'Description', type: 'text', placeholder: 'Enter description' }
          ]
        }
      }
    }
  ];

  optionsMap: { [key: string]: any[] } = {
    processId: [],
    subProcesses: []
  };
  model: any = { processId: '', subProcesses: [] };
  loading = true;
  editingRow: any = null;
  showAddProcessDialog = false;
  quickCodeOptions: any[] = [];
  selectedQuickCode: any = null;
  newProcessDescription: string = '';

  ngOnInit(): void {
    // Detect viewOnly mode from navigation state
    const nav = window.history.state;
    if (nav && nav.viewOnly) {
      this.viewOnly = true;
    }
    // Prefill form if data is passed via router state
    const formData = this.navigationDataService.getData() || nav?.row?.SubProcess?.[0] || { processId: nav?.row?.id };
    if (formData) {
      this.model = { ...this.model, ...formData };
      // Set the dropdown selection if processId is present
      if (formData.processId) {
        this.model.processId = formData.processId;
        this.isEditMode = true;
      }
      // If subProcesses is present in formData, use it
      if (formData.subProcesses) {
        this.selectedProcessSubProcesses = formData.subProcesses.map((s: any) => ({ ...s }));
      }
    }
    this.checkMobile();
    window.addEventListener('resize', this.checkMobile.bind(this));
    this.loadProcessOptions();
    if (!this.model.subProcesses || this.model.subProcesses.length === 0) {
      this.model.subProcesses = [this.getEmptySubProcessRow()];
    }
  }

  checkMobile() {
    this.isMobile = window.innerWidth <= 768;
  }

  loadProcessOptions() {
    // Only fetch process list, not subProcesses here
    const payload = { sortBy: 'nameCode', sortOrder: 'asc' };
    this.operationService.getProcess(payload).subscribe((response: any) => {
      this.optionsMap['processId'] = (response?.data?.data || []).map((p: any) => ({
        id: p.id,
        nameCode: p.nameCode
      }));
      this.loading = false;
      // After loading options, if processId is set, load sub processes
      if (this.model.processId) {
        this.onProcessChange();
      }
    });
  }

  onProcessChange() {
    // Call detailProcess API to get subProcesses for selected process
    if (!this.model.processId) {
      this.selectedProcessSubProcesses = [];
      this.editingSubProcess = null;
      return;
    }
    const payload = {
      select: { nameCode: true, id: true, subProcesses: { select: { name: true, description: true, id: true } } },
      id: this.model.processId
    };
    this.processService.detailProcess(this.model.processId, payload).subscribe((response: any) => {
      const subProcesses = response?.data?.data?.subProcesses || [];
      this.selectedProcessSubProcesses = subProcesses.map((sub: any) => ({
        id: sub.id,
        name: sub.name,
        description: sub.description,
        editing: false
      }));
      this.model.subProcesses = this.selectedProcessSubProcesses.map((sub: any) => ({ ...sub }));
      this.editingSubProcess = null;
    });
  }

  addNewSubProcessRow() {
    // Validation: Only add new row if previous row is filled
    if (this.selectedProcessSubProcesses.length > 0) {
      const last = this.selectedProcessSubProcesses[this.selectedProcessSubProcesses.length - 1];
      if (!last.name || !last.description) {
        this.utilityService.showWarn(
          this.t('errorMessages.subProcessAddValidation', 'Please fill all fields in the current row before adding a new one.')
        );
        return;
      }
    }
    const newSubProcess = { name: '', description: '', editing: true };
    this.selectedProcessSubProcesses = [...this.selectedProcessSubProcesses, newSubProcess];
    this.editingSubProcess = newSubProcess;
    if (this.dataTable && this.selectedProcessSubProcesses) {
      setTimeout(() => {
        const totalRecords = this.selectedProcessSubProcesses.length;
        const rows = this.dataTable.rows || 10;
        const lastPage = Math.max(Math.ceil(totalRecords / rows) - 1, 0);
        const event: TablePageEvent = { first: lastPage * rows, rows };
        this.dataTable.reset();
        setTimeout(() => { this.dataTable.onPageChange(event); }, 50);
      }, 100);
    }
  }

  editSubProcessRow(sub: any) {
    sub.editing = true;
    this.editingSubProcess = sub;
  }

  saveSubProcessEdit(sub: any) {
    if (!sub.name || sub.name.trim() === '') {
      this.utilityService.showWarn(
        this.t('errorMessages.subProcessNameRequired', 'Please enter a name for the subprocess.')
      );
      return;
    }
    // Check for duplicate name (case-insensitive, trimmed) in other rows
    const nameToCheck = sub.name.trim().toLowerCase();
    const isDuplicate = this.selectedProcessSubProcesses.some((s: any) => s !== sub && s.name && s.name.trim().toLowerCase() === nameToCheck);
    if (isDuplicate) {
      this.utilityService.showWarn(
        this.t('errorMessages.subProcessDuplicate', 'Duplicate subprocess name is not allowed.')
      );
      return;
    }
    if (!sub.id) {
      // New subprocess, call API
      const payload = {
        name: sub.name,
        description: sub.description,
        processId: this.model.processId
      };
      this.processService.addSubProcessForm(payload).subscribe({
        next: (response: any) => {
          if (response?.data?.id) {
            sub.id = response.data.id;
          }
          sub.editing = false;
          this.editingSubProcess = null;
        }
      });
    } else {
      // Existing subprocess, call update API
      const payload = {
        name: sub.name,
        description: sub.description,
        processId: this.model.processId
      };
      this.processService.updateSubProcessForm(sub.id, payload).subscribe({
        next: () => {
          sub.editing = false;
          this.editingSubProcess = null;
        }
      });
    }
  }

  cancelSubProcessEdit(sub: any) {
    if (!sub.id) {
      this.selectedProcessSubProcesses = this.selectedProcessSubProcesses.filter(s => s !== sub);
    } else {
      sub.editing = false;
    }
    this.editingSubProcess = null;
    if (this.model?.subProcesses) {
      this.model.subProcesses = this.model.subProcesses.filter((s: any) => s !== sub || s.id);
    }
  }

  deleteSubProcessRow(sub: any) {
    const updateTabularFromField = () => {
      if (this.selectedProcessSubProcesses.length > 0) {
        const lastTo = this.selectedProcessSubProcesses[this.selectedProcessSubProcesses.length - 1].to || '';
        this.selectedProcessSubProcesses = this.selectedProcessSubProcesses.map(row => ({ ...row, from: lastTo }));
      }
    };
    if (sub.id) {
      this.processService.deleteSubProcessForm([sub.id]).subscribe({
        next: () => {
          this.selectedProcessSubProcesses = this.selectedProcessSubProcesses.filter(s => s !== sub);
          updateTabularFromField();
          this.loadProcessOptions();
        }
      });
    } else {
      this.selectedProcessSubProcesses = this.selectedProcessSubProcesses.filter(s => s !== sub);
      updateTabularFromField();
    }
  }

  getEmptySubProcessRow(): any {
    return { subProcessName: '', description: '', editing: true };
  }


}




