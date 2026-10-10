import { Component, inject, OnInit, AfterViewInit, ViewChild, TemplateRef, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { InputTextModule } from 'primeng/inputtext';
import { TooltipModule } from 'primeng/tooltip';
import { ConfirmationService } from 'primeng/api';

import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { AiService } from '../../ai.service';
import { AI_DOCUMENT_TYPE } from '@/apiEndPoint';
import { environment } from 'src/environment/environment';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';

@Component({
  selector: 'app-sub-document-form',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    ConfirmDialogModule,
    DialogModule,
    DropdownModule,
    InputTextModule,
    TooltipModule,
    SortableFilterTableComponent
  ],
  providers: [ConfirmationService],
  templateUrl: './sub-document-form.component.html',
  styleUrl: './sub-document-form.component.scss'
})
export class SubDocumentFormComponent implements OnInit, AfterViewInit {
  private router = inject(Router);
  private utilityService = inject(UtilityService);
  private aiService = inject(AiService);
  private commonFunctionService = inject(CommonFunctionService);
  private confirmationService = inject(ConfirmationService);
  private cdr = inject(ChangeDetectorRef);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  isMobile = false;
  viewOnly = false;
  
  model: any = { documentTypeId: '' };
  documentTypeOptions: any[] = [];
  subDocuments: any[] = [];
  
  editingRow: any = null;
  loading = false;

  @ViewChild('lineNoCol', { static: false }) lineNoCol!: TemplateRef<any>;
  @ViewChild('nameCol', { static: false }) nameCol!: TemplateRef<any>;
  @ViewChild('codeCol', { static: false }) codeCol!: TemplateRef<any>;
  @ViewChild('descriptionCol', { static: false }) descriptionCol!: TemplateRef<any>;

  cellTemplatesMap: { [key: string]: TemplateRef<any> } = {};
  subDocumentColumns: SortableFilterColumn[] = [];

  ngOnInit(): void {
    this.initColumns();

    const nav = window.history.state;
    if (nav && nav.viewOnly) {
      this.viewOnly = true;
    }
    const row = nav?.row;
    
    if (row && row.id) {
      this.model.documentTypeId = row.id;
      // Initialize with the provided row to avoid waiting for search if possible
      this.documentTypeOptions = [{
        id: row.id,
        name: row.name || row.code || row.nameCode || 'Document Type'
      }];
      this.loadSubDocuments(this.model.documentTypeId);
    }
    
    this.checkMobile();
    window.addEventListener('resize', this.checkMobile.bind(this));
    
    // Load initial options
    this.loadDocumentTypeOptions();
  }

  ngAfterViewInit(): void {
    this.cellTemplatesMap = {
      lineNo: this.lineNoCol,
      name: this.nameCol,
      code: this.codeCol,
      description: this.descriptionCol
    };
    this.cdr.markForCheck();
  }

  initColumns(): void {
    this.subDocumentColumns = [
      { key: 'lineNo', header: '#', sortable: false, filterable: false, minWidth: '60px', align: 'center' },
      { key: 'name', header: this.t('label.name', 'Name'), minWidth: '150px' },
      { key: 'code', header: this.t('label.code', 'Code'), minWidth: '150px' },
      { key: 'description', header: this.t('label.description', 'Description'), minWidth: '200px' }
    ];
  }
  
  checkMobile() {
    this.isMobile = window.innerWidth <= 768;
  }
  
  onDocumentTypeTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    const payload = {
      page: 1,
      limit: 25,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      ...(searchTerm ? { search: { name: searchTerm } } : {})
    };
    
    this.aiService.getAiDocumentTypes(payload).subscribe((res: any) => {
      this.documentTypeOptions = (res?.data?.data || []).map((e: any) => ({
        id: e.id,
        name: e.name || e.nameCode || e.code
      }));
    });
  }
  
  loadDocumentTypeOptions() {
    const payload = {
      page: 1,
      limit: 25,
      sortBy: 'createdAt',
      sortOrder: 'desc'
    };
    this.aiService.getAiDocumentTypes(payload).subscribe((res: any) => {
      this.documentTypeOptions = (res?.data?.data || []).map((e: any) => ({
        id: e.id,
        name: e.name || e.nameCode || e.code
      }));
    });
  }
  
  onDocumentTypeChange() {
    this.subDocuments = [];
    this.editingRow = null;
    if (this.model.documentTypeId) {
      this.loadSubDocuments(this.model.documentTypeId);
    }
  }
  
  loadSubDocuments(documentTypeId: string) {
    this.loading = true;
    const payload = {
      page: 1,
      limit: 100,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      filter: { documentTypeId: documentTypeId },
      filters: { documentTypeId: documentTypeId }
    };
    
    this.aiService.getAiSubDocumentTypes(payload).subscribe({
      next: (res: any) => {
        const data = res?.data?.data || res?.data || [];
        this.subDocuments = (Array.isArray(data) ? data : []).map(item => ({
          ...item,
          editing: false
        }));
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error(err);
        this.loading = false;
        this.cdr.markForCheck();
      }
    });
  }
  
  addNewSubDocumentRow() {
    if (this.subDocuments.some(doc => doc.editing && !doc.id)) {
      this.utilityService.showWarn(this.t('errorMessages.saveUnsavedRow', 'Please save the current new row before adding another.'));
      return;
    }
    
    const newRow = {
      name: '',
      code: '',
      description: '',
      editing: true
    };
    
    this.subDocuments = [...this.subDocuments, newRow];
    this.editingRow = newRow;
  }
  
  editSubDocumentRow(doc: any) {
    doc.editing = true;
    doc._original = { ...doc };
    this.editingRow = doc;
    this.subDocuments = [...this.subDocuments];
  }
  
  saveSubDocumentEdit(doc: any) {
    if (!doc.name || !doc.code) {
      this.utilityService.showWarn(this.t('errorMessages.fillRequiredFields', 'Please fill all required fields (Name, Code).'));
      return;
    }
    
    const payload = {
      name: doc.name,
      code: doc.code,
      description: doc.description || '',
      documentTypeId: this.model.documentTypeId
    };
    
    if (!doc.id) {
      // Create new
      this.aiService.addAiSubDocumentType(payload).subscribe({
        next: (res: any) => {
          if (res?.data?.id) {
            doc.id = res.data.id;
          }
          doc.editing = false;
          this.editingRow = null;
          this.utilityService.showSuccess(res?.message || this.t('info.subDocumentAddedSuccess', 'Sub Document added successfully.'));
          this.loadSubDocuments(this.model.documentTypeId);
        },
        error: (err) => {
           this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToAddSubDocument', 'Failed to add sub document.'));
        }
      });
    } else {
      // Update existing
      this.aiService.updateAiSubDocumentType(doc.id, payload).subscribe({
        next: (res: any) => {
          doc.editing = false;
          delete doc._original;
          this.editingRow = null;
          this.utilityService.showSuccess(res?.message || this.t('info.subDocumentUpdatedSuccess', 'Sub Document updated successfully.'));
          this.loadSubDocuments(this.model.documentTypeId);
        },
        error: (err) => {
           this.utilityService.showError(err?.error?.message || this.t('errorMessages.failedToUpdateSubDocument', 'Failed to update sub document.'));
        }
      });
    }
  }
  
  cancelSubDocumentEdit(doc: any) {
    if (!doc.id) {
      // Remove unsaved row
      this.subDocuments = this.subDocuments.filter(d => d !== doc);
    } else {
      // Revert to original
      Object.assign(doc, doc._original);
      doc.editing = false;
      delete doc._original;
      this.subDocuments = [...this.subDocuments];
    }
    this.editingRow = null;
  }
  
  confirmDeleteSubDocumentRow(doc: any) {
    if (!doc.id) {
      this.subDocuments = this.subDocuments.filter(d => d !== doc);
      return;
    }
    
    this.confirmationService.confirm({
      message: this.t('dialogs.confirmDeleteRecords', 'Are you sure you want to delete {count} record(s)?', { count: 1 }),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.aiService.deleteAiSubDocumentType(doc.id).subscribe({
          next: () => {
            this.subDocuments = this.subDocuments.filter(d => d !== doc);
          }
        });
      }
    });
  }
  
  goBack() {
    this.router.navigate(['/ai/ai-document-type']);
  }
}

