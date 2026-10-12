import { Component, inject, ViewEncapsulation } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { MasterListComponent } from '@/shared/master-list.component';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { MenuModule } from 'primeng/menu';
import { MenuItem } from 'primeng/api';
import { TabsModule } from 'primeng/tabs';
import { FormsModule } from '@angular/forms';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { ConfigService } from '@/pages/master/config/config.service';
import { BookingService } from '@/pages/booking-request/services/booking.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { EMPLOYEE_ENDPOINTS } from '@/apiEndPoint';
import { environment } from 'src/environment/environment';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { IssuePackingMaterialExecutionComponent } from './issue-packing-material-execution.component';
import { CrewAssignmentExecutionComponent } from './crew-assignment-execution.component';
import { DefaultJobExecutionComponent } from './default-job-execution.component';

interface BookingTaskInstruction {
  id: string;
  remarks: string | null;
  instruction?: {
    id: string;
    name: string;
    code: string;
    nameCode: string;
    description: string;
    instructionType?: {
      id: string;
      codeValue: string;
    };
  };
}

interface BookingTaskAction {
  id: string;
  actionType: string;
  actionText: string;
  mandatory: boolean;
  status?: string;
  remarks?: string | null;
  completedAt?: string | null;
  inputCompletedAt?: string | null;
}

interface BookingTask {
  id: string;
  sequence: number;
  name: string;
  mandatory: boolean;
  status: string;
  remarks: string | null;
  started?: boolean;
  ended?: boolean;
  performedAt?: string | null;
  inputPerformedAt?: string | null;
  startedAt?: string | null;
  inputStartedAt?: string | null;
  completedAt?: string | null;
  inputCompletedAt?: string | null;
  taskInstructions?: BookingTaskInstruction[];
  taskActions?: BookingTaskAction[];
}

interface BookingJobRow {
  id: string;
  serviceName?: string;
  subServiceName?: string;
  jobName?: string;
  jobEquipments?: JobEquipment[];
  jobResources?: JobResource[];
  materialIssues?: MaterialIssue[];
  jobInstructions?: JobInstruction[];
  bookingRequest?: BookingRequestData;
  totalVolume?: number | null;
  totalWeight?: number | null;
  totalPackages?: number | null;
  bookingTask?: BookingTask[];
}

interface BookingRequestData {
  totalWeight?: number | null;
  totalVolume?: number | null;
  articles?: BookingArticle[];
}

interface BookingArticle {
  articleName?: string;
  packingRequired?: boolean;
  quantity?: number;
  article?: {
    packingMaterials?: PackingMaterial[];
  };
}

interface PackingMaterial {
  requiredUom?: string;
  requiredQty?: number;
  stockedUom?: string;
  stockedQty?: number;
  item?: {
    nameCode?: string;
  };
}

interface UniquePackingMaterial {
  itemNameCode: string;
  requiredUom: string;
  stockedUom: string;
  requiredQty: number;
  stockedQty: number;
}

interface JobEquipment {
  equipmentId?: string;
  quantity?: number;
  remark?: string;
  equipment?: {
    nameCode?: string;
  };
  location?: {
    codeValue?: string;
  };
}

interface JobResource {
  roleId?: string;
  qty?: number;
  assignments?: ResourceAssignmentRow[];
  role?: {
    nameCode?: string;
  };
}

interface MaterialIssue {
  itemId?: string;
  quantity?: number;
  uom?: string;
  item?: {
    nameCode?: string;
  };
}

interface JobInstruction {
  description?: string;
  instruction?: {
    nameCode?: string;
  };
}

interface ResourceAssignmentRow {
  employeeId: string | null;
  employeeNameCode?: string;
  selectedEmployeeData?: { id: string; nameCode: string } | null;
  /** Raw API field — populated by backend, not used directly in UI */
  employee?: { id?: string; nameCode?: string };
}

interface ResourceRoleSection {
  roleId: string;
  roleName: string;
  qty: number;
  assignments: ResourceAssignmentRow[];
  employeePayload: any;
  collapsed: boolean;
}

type TaskOperationType = 'start' | 'end' | 'completeAction' | 'jobStart' | 'jobEnd';

@Component({
  selector: 'app-non-transport-job-execution',
  standalone: true,
  imports: [
    CommonModule,
    MasterListComponent,
    ButtonModule,
    TooltipModule,
    DialogModule,
    TableModule,
    MenuModule,
    TabsModule,
    FormsModule,
    IssuePackingMaterialExecutionComponent,
    CrewAssignmentExecutionComponent,
    DefaultJobExecutionComponent
  ],
  templateUrl: './non-transport-job-execution.component.html',
  styleUrl: './non-transport-job-execution.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class NonTransportJobExecutionComponent {
  private router = inject(Router);
  private roleManagementService = inject(RoleManagementService);
  private configService = inject(ConfigService);
  private bookingService = inject(BookingService);
  private utilityService = inject(UtilityService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);


  rowData: any[] = [];
  totalItems = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: 'createdAt', sortOrder: 'desc' };

  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = false;
  showPlanning = false;
  planningDialogVisible = false;
  issuePackingMaterialDialogVisible = false;
  crewAssignmentDialogVisible = false;
  defaultExecutionDialogVisible = false;
  activeTab: string = '5';
  selectedPlanningRow: BookingJobRow | null = null;
  instructionDialogVisible = false;
  actionDialogVisible = false;
  jobEquipmentsDialogVisible = false;
  materialIssuesDialogVisible = false;
  jobInstructionsDialogVisible = false;
  assignResourceDialogVisible = false;
  articlesDialogVisible = false;
  rightPanelCollapsed = false;
  selectedInstructionTask: BookingTask | null = null;
  selectedActionTask: BookingTask | null = null;
  selectedActionList: BookingTaskAction[] = [];
  resourceRoleSections: ResourceRoleSection[] = [];
  readonly employeeEndpoint = environment.baseUrls.api + EMPLOYEE_ENDPOINTS.GET_ALL;
  isSubmittingResources = false;
  isCompletingAction = false;
  taskOperationDialogVisible = false;
  taskOperationType: TaskOperationType | null = null;
  selectedOperationTask: BookingTask | null = null;
  selectedOperationAction: BookingTaskAction | null = null;
  operationDateTime = '';
  operationRemark = '';
  uniquePackingMaterials: UniquePackingMaterial[] = [];
  isIssueSlipGenerated = false;
  isGeneratingIssueSlip = false;
  issueSlipActionItems: MenuItem[] = [];
  startingTaskIds = new Set<string>();
  endingTaskIds = new Set<string>();

  moduleName = '';
  componentName = '';

  columnDefs: any[] = [];
  defaultColDef = {
    resizable: true,
    editable: true,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150,
    suppressSorting: false,
    suppressFilterSync: true
  };

  gridOptions = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true
    }
  };

  exportFn = (payload: any) => this.configService.getJob(payload);

  constructor(private route: ActivatedRoute) {

  }

  ngOnInit(): void {
    this.route.queryParams.subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        this.moduleName = sessionStorage.getItem('currentModule') || '';
        this.componentName = sessionStorage.getItem('currentComponent') || '';
      }
    });
    this.getData(this.lastPayload);
    this.setToolbarPermissions();
    this.initializeIssueSlipActionItems();
  }

  executeJob(selectedRow: any): void {
    if (!selectedRow) {
      this.utilityService.showWarn(this.t('errorMessages.selectAtLeastOneRecord', 'Please select at least one record.'));
      return;
    }
    const selectedRows = Array.isArray(selectedRow) ? selectedRow : [selectedRow];
    if (selectedRows.length !== 1) {
      this.utilityService.showWarn(this.t('errorMessages.selectSingleRecordOnly', 'Please select exactly one record.'));
      return;
    }

    if (selectedRows[0]?.id) {
      this.bookingService.getBookingJobById(selectedRows[0].id, this.buildBookingJobDetailPayload()).subscribe((response) => {
        this.selectedPlanningRow = this.normalizePlanningRow(response?.data?.data || null);
        this.instructionDialogVisible = false;
        this.actionDialogVisible = false;
        this.jobEquipmentsDialogVisible = false;
        this.materialIssuesDialogVisible = false;
        this.jobInstructionsDialogVisible = false;
        this.assignResourceDialogVisible = false;
        this.articlesDialogVisible = false;
        this.rightPanelCollapsed = false;
        this.selectedInstructionTask = null;
        this.selectedActionTask = null;
        this.selectedActionList = [];
        this.resourceRoleSections = [];
        this.uniquePackingMaterials = this.buildUniquePackingMaterials();
        this.buildRoleWiseResourceSections();
        this.activeTab = '5';
        this.isIssueSlipGenerated = false;
        this.openExecutionDialogForJobName(this.selectedPlanningRow?.jobName || '');
      });
    }

  }

  private openExecutionDialogForJobName(jobName: string): void {
    const normalizedJobName = this.normalizeJobName(jobName);
    this.planningDialogVisible = false;
    this.issuePackingMaterialDialogVisible = normalizedJobName === 'HHOG-Issue Packing Material';
    this.crewAssignmentDialogVisible = normalizedJobName === 'HHOG-Packing Crew Assignment'
      || normalizedJobName === 'HHOG-Delivery Scheduling And Crew Assignment';
    this.defaultExecutionDialogVisible = !this.issuePackingMaterialDialogVisible && !this.crewAssignmentDialogVisible;
  }

  private normalizeJobName(jobName: string): string {
    return (jobName || '').replace(/\s*\([^)]*\)\s*$/, '').trim();
  }

  private buildBookingJobDetailPayload(): any {
    return {
      select: {
        jobName: true,
        id: true,
        jobType: true,
        jobLocation: true,
        jobPurpose: true,
        jobDescription: true,
        expectedDuration: true,
        startDate: true,
        totalWeight: true,
        totalVolume: true,
        totalPackages: true,
        jobEquipments: {
          select: {
            remark: true,
            quantity: true,
            equipment: {
              select: {
                nameCode: true
              }
            },
            location: {
              select: {
                codeValue: true
              }
            }
          }
        },

        jobResources: {
          select: {
            assignments: { select: { employeeId: true, employee: { select: { nameCode: true, id: true } } } },
            roleId: true,
            baseUom: true,
            remark: true,
            baseQty: true,
            resourceType: true,
            qty: true,
            role: {
              select: {
                nameCode: true
              }
            }
          }
        },

        materialIssues: {
          select: {
            uom: true,
            quantity: true,
            item: {
              select: {
                nameCode: true
              }
            }
          }
        },

        jobInstructions: {
          select: {
            description: true,
            instruction: {
              select: {
                nameCode: true
              }
            }
          }
        },

        bookingTask: {
          select: {
            name: true,
            sequence: true,
            mandatory: true,
            status: true,
            remarks: true,
            id: true,
            performedAt: true,
            inputPerformedAt: true,
            startedAt: true,
            inputStartedAt: true,
            completedAt: true,
            inputCompletedAt: true,
            taskActions: {
              select: {
                completedAt: true,
                inputCompletedAt: true,
                remarks: true,
                id: true,
                actionType: true,
                actionText: true,
                mandatory: true,
                status: true
              }
            },

            taskInstructions: {
              select: {
                instruction: { select: { nameCode: true, code: true, description: true } },
                remarks: true
              }
            }
          }
        },

        bookingRequest: { 
          select: { 
            totalWeight: true,
            totalVolume: true,
            bookingNo: true,
            consignorAddress:true,
            instructions: true,
            id: true,
            articles: {
              select: {
                articleName: true,
                packingRequired: true,
                quantity: true,
                article: {
                  select: {
                    packingMaterials: {
                      select: {
                        requiredUom: true,
                        requiredQty: true,
                        stockedUom: true,
                        stockedQty: true,
                        itemId: true,
                        articleMasterId: true,

                        item: {
                          select: {
                            nameCode: true,
                            itemName: true,
                            uom: true,
                            id: true,
                            itemCode: true,
                          }
                        }
                      }
                    }
                  }
                }
              }
            },
            customer: { select: { nameCode: true, id: true} },
            bookingBranch:{select: {nameCode: true, id: true, Store:{select:{storeName: true, id: true }}}},
            servingBranch:{select: {nameCode: true, id: true}},
          } 
        }
      }
    };
  }

  refreshExecutionDetailsAndKeepPopupState(): void {
    const bookingJobId = this.selectedPlanningRow?.id;
    if (!bookingJobId) {
      return;
    }

    this.bookingService.getBookingJobById(bookingJobId, this.buildBookingJobDetailPayload()).subscribe({
      next: (response) => {
        this.selectedPlanningRow = this.normalizePlanningRow(response?.data?.data || null);
        this.uniquePackingMaterials = this.buildUniquePackingMaterials();
        this.buildRoleWiseResourceSections();
        this.syncSelectedTaskDialogsFromLatestDetail();
      }
    });
  }

  private normalizePlanningRow(row: BookingJobRow | null): BookingJobRow | null {
    if (!row) {
      return null;
    }

    const bookingTask = Array.isArray(row.bookingTask)
      ? [...row.bookingTask].sort((a, b) => Number(a?.sequence || 0) - Number(b?.sequence || 0))
      : [];

    return {
      ...row,
      bookingTask
    };
  }

  private syncSelectedTaskDialogsFromLatestDetail(): void {
    const latestTasks = this.selectedPlanningRow?.bookingTask || [];

    if (this.selectedInstructionTask?.id) {
      const latestInstructionTask = latestTasks.find((task) => task?.id === this.selectedInstructionTask?.id) || null;
      this.selectedInstructionTask = latestInstructionTask;
      if (this.instructionDialogVisible && !latestInstructionTask) {
        this.instructionDialogVisible = false;
      }
    }

    if (this.selectedActionTask?.id) {
      const latestActionTask = latestTasks.find((task) => task?.id === this.selectedActionTask?.id) || null;
      this.selectedActionTask = latestActionTask;
      this.selectedActionList = latestActionTask
        ? (latestActionTask.taskActions || []).map((action) => ({
          ...action,
          status: action.status || 'Pending'
        }))
        : [];

      if (this.actionDialogVisible && !latestActionTask) {
        this.actionDialogVisible = false;
      }
    }
  }

  closePlanningDialog(): void {
    this.planningDialogVisible = false;
    this.issuePackingMaterialDialogVisible = false;
    this.crewAssignmentDialogVisible = false;
    this.defaultExecutionDialogVisible = false;
    this.activeTab = '5';
    this.selectedPlanningRow = null;
    this.instructionDialogVisible = false;
    this.actionDialogVisible = false;
    this.jobEquipmentsDialogVisible = false;
    this.materialIssuesDialogVisible = false;
    this.jobInstructionsDialogVisible = false;
    this.assignResourceDialogVisible = false;
    this.articlesDialogVisible = false;
    this.rightPanelCollapsed = false;
    this.selectedInstructionTask = null;
    this.selectedActionTask = null;
    this.selectedActionList = [];
    this.resourceRoleSections = [];
    this.uniquePackingMaterials = [];
    this.isIssueSlipGenerated = false;
  }

  openJobEquipmentsDialog(): void {
    this.jobEquipmentsDialogVisible = true;
  }

  closeJobEquipmentsDialog(): void {
    this.jobEquipmentsDialogVisible = false;
  }

  openMaterialIssuesDialog(): void {
    this.materialIssuesDialogVisible = true;
  }

  closeMaterialIssuesDialog(): void {
    this.materialIssuesDialogVisible = false;
  }

  openJobInstructionsDialog(): void {
    this.jobInstructionsDialogVisible = true;
  }

  closeJobInstructionsDialog(): void {
    this.jobInstructionsDialogVisible = false;
  }

  openAssignResourceDialog(): void {
    this.buildRoleWiseResourceSections();
    this.assignResourceDialogVisible = true;
  }

  closeAssignResourceDialog(): void {
    this.assignResourceDialogVisible = false;
    this.resourceRoleSections = [];
  }

  openArticlesDialog(): void {
    this.uniquePackingMaterials = this.buildUniquePackingMaterials();
    this.articlesDialogVisible = true;
  }

  closeArticlesDialog(): void {
    this.articlesDialogVisible = false;
  }

  getArticlesList(): BookingArticle[] {
    return this.selectedPlanningRow?.bookingRequest?.articles || [];
  }

  getJobEquipmentsCount(): number {
    return this.selectedPlanningRow?.jobEquipments?.length || 0;
  }

  getMaterialIssuesCount(): number {
    return this.selectedPlanningRow?.materialIssues?.length || 0;
  }

  getJobInstructionsCount(): number {
    return this.selectedPlanningRow?.jobInstructions?.length || 0;
  }

  getArticlesCount(): number {
    return this.getArticlesList().length;
  }

  getAssignResourcesCount(): number {
    return this.selectedPlanningRow?.jobResources?.length || 0;
  }

  generateIssueSlip(): void {
    if (!this.selectedPlanningRow?.id) {
      this.utilityService.showWarn(this.t('errorMessages.noDataFound', 'No data found'));
      return;
    }

    const payload = {
      generateIssueSlip: true,
      bookingJobId: this.selectedPlanningRow.id,
      packingMaterials: this.uniquePackingMaterials,
      generatedAt: new Date().toISOString()
    };

    this.isGeneratingIssueSlip = true;
    this.bookingService.generateIssueSlip(this.selectedPlanningRow.id, payload).subscribe({
      next: () => {
        this.isGeneratingIssueSlip = false;
        this.isIssueSlipGenerated = true;
        this.utilityService.showSuccess(this.t('success.issueSlipGenerated', 'Issue slip generated successfully.'));
      },
      error: () => {
        this.isGeneratingIssueSlip = false;
      }
    });
  }

  printIssueSlip(): void {
    const printWindow = window.open('', '_blank', 'width=900,height=700');
    if (!printWindow) {
      this.utilityService.showWarn(this.t('errorMessages.popupBlocked', 'Popup blocked. Please allow popups to print.'));
      return;
    }

    printWindow.document.write(this.buildIssueSlipPrintHtml());
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  }

  saveIssueSlipAsPdf(): void {
    const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
    pdf.setFontSize(14);
    pdf.text(this.t('label.issueSlip', 'Issue Slip'), 40, 40);

    autoTable(pdf, {
      startY: 60,
      head: [[
        this.t('label.item', 'Item'),
        this.t('label.requiredUom', 'Required UOM'),
        this.t('label.requiredQty', 'Required Qty'),
        this.t('label.stockedUom', 'Stocked UOM'),
        this.t('label.stockedQty', 'Stocked Qty')
      ]],
      body: this.uniquePackingMaterials.map((row) => [
        row.itemNameCode,
        row.requiredUom,
        row.requiredQty,
        row.stockedUom,
        row.stockedQty
      ])
    });

    const fileSuffix = this.selectedPlanningRow?.id || 'issue-slip';
    pdf.save(`issue-slip-${fileSuffix}.pdf`);
  }

  openInstructionsDialog(task: BookingTask): void {
    this.selectedInstructionTask = task;
    this.instructionDialogVisible = true;
  }

  closeInstructionsDialog(): void {
    this.instructionDialogVisible = false;
    this.selectedInstructionTask = null;
  }

  openActionsDialog(task: BookingTask): void {
    this.selectedActionTask = task;
    this.selectedActionList = (task.taskActions || []).map((action) => ({
      ...action,
      status: action.status || (this.isTaskActionCompleted(action) ? 'Completed' : 'Pending')
    }));
    this.actionDialogVisible = true;
  }

  closeActionsDialog(): void {
    this.actionDialogVisible = false;
    this.selectedActionTask = null;
    this.selectedActionList = [];
  }

  startJobExecution(): void {
    this.taskOperationType = 'jobStart';
    this.selectedOperationTask = null;
    this.selectedOperationAction = null;
    this.operationDateTime = this.getCurrentDateTimeLocal();
    this.operationRemark = '';
    this.taskOperationDialogVisible = true;
  }

  endJobExecution(): void {
    this.taskOperationType = 'jobEnd';
    this.selectedOperationTask = null;
    this.selectedOperationAction = null;
    this.operationDateTime = this.getCurrentDateTimeLocal();
    this.operationRemark = '';
    this.taskOperationDialogVisible = true;
  }

  onEmployeeSelected(sectionIndex: number, rowIndex: number, employeeId: string): void {
    const section = this.resourceRoleSections[sectionIndex];
    if (!section) {
      return;
    }
    const row = section.assignments[rowIndex];
    if (!row) {
      return;
    }

    if (!employeeId) {
      row.employeeId = null;
      row.selectedEmployeeData = null;
      row.employeeNameCode = '';
      return;
    }

    const isDuplicate = this.resourceRoleSections.some((s, si) =>
      s.assignments.some((a, ri) =>
        !!a.employeeId && a.employeeId === employeeId && !(si === sectionIndex && ri === rowIndex)
      )
    );

    if (isDuplicate) {
      this.utilityService.showWarn(this.t('errorMessages.duplicateEmployeeInAssignResource', 'Duplicate employee found. Each row must have a different employee.'));
      row.employeeId = null;
      row.selectedEmployeeData = null;
      row.employeeNameCode = '';
      return;
    }

    row.employeeId = employeeId;
  }

  onEmployeeOptionSelect(sectionIndex: number, rowIndex: number, option: { id: string; nameCode: string } | null): void {
    const section = this.resourceRoleSections[sectionIndex];
    if (!section) {
      return;
    }
    const row = section.assignments[rowIndex];
    if (!row) {
      return;
    }
    // Guard: if the selection was rejected as a duplicate in onEmployeeSelected,
    // row.employeeId will be null — skip updating selectedEmployeeData.
    if (option !== null && option?.id !== row.employeeId) {
      return;
    }
    row.selectedEmployeeData = option ? { id: option.id, nameCode: option.nameCode } : null;
    row.employeeNameCode = option?.nameCode || '';
  }

  buildEmployeePayload(roleId: string): any {
    return {
      filters: { roleId },
      select: { id: true, nameCode: true },
      sortBy: 'nameCode',
      sortOrder: 'asc'
    };
  }

  canSubmitAssignedResources(): boolean {
    if (this.isAssignResourceReadOnly()) {
      return false;
    }

    if (!this.resourceRoleSections.length) {
      return false;
    }

    return this.resourceRoleSections.every((section) =>
      section.assignments.every((assignment) => !!assignment.employeeId)
    );
  }

  submitAssignedResources(): void {
    if (!this.selectedPlanningRow?.id) {
      this.utilityService.showWarn(this.t('errorMessages.noDataFound', 'No data found'));
      return;
    }

    const allFilled = this.resourceRoleSections.every((section) =>
      section.assignments.every((assignment) => !!assignment.employeeId)
    );
    if (!allFilled) {
      this.utilityService.showWarn(this.t('errorMessages.allEmployeesMustBeAssigned', 'All employee rows must be filled before submitting.'));
      return;
    }

    const allEmployeeIds = this.resourceRoleSections.flatMap((section) =>
      section.assignments.map((a) => a.employeeId).filter((id) => !!id)
    );
    const hasDuplicates = allEmployeeIds.length !== new Set(allEmployeeIds).size;
    if (hasDuplicates) {
      this.utilityService.showWarn(this.t('errorMessages.duplicateEmployeeInAssignResource', 'Duplicate employee found. Each row must have a different employee.'));
      return;
    }

    const employeeDetails = this.resourceRoleSections.flatMap((section) =>
      section.assignments
        .filter((assignment) => !!assignment.employeeId)
        .map((assignment) => ({
          roleId: section.roleId,
          employeeId: assignment.employeeId
        }))
    );

    const payload = {
      employeeDetails
    };

    this.isSubmittingResources = true;
    this.bookingService.assignResourcesToBookingJob(this.selectedPlanningRow.id, payload).subscribe({
      next: () => {
        this.isSubmittingResources = false;
        this.utilityService.showSuccess(this.t('success.resourceAssigned', 'Resource assigned successfully.'));
        this.refreshExecutionDetailsAndKeepPopupState();
      },
      error: () => {
        this.isSubmittingResources = false;
      }
    });
  }

  completeTaskAction(action: BookingTaskAction): void {
    if (this.isTaskActionCompleted(action) || !this.selectedPlanningRow?.id || this.isCompletingAction) {
      return;
    }

    this.taskOperationType = 'completeAction';
    this.selectedOperationTask = this.selectedActionTask;
    this.selectedOperationAction = action;
    this.operationDateTime = this.toDateTimeLocalInput(action?.inputCompletedAt) || this.getCurrentDateTimeLocal();
    this.operationRemark = action?.remarks || '';
    this.taskOperationDialogVisible = true;
  }

  confirmTaskOperation(): void {
    if (!this.taskOperationType) {
      return;
    }

    if (this.isTaskOperationReadOnly()) {
      return;
    }

    if (!this.operationDateTime) {
      this.utilityService.showWarn(this.t('errorMessages.selectDate', 'Please select date and time.'));
      return;
    }

    if (this.taskOperationType === 'start' && this.selectedOperationTask) {
      const existingEndDateTime = this.toDateTimeLocalInput(
        this.selectedOperationTask.inputCompletedAt
        || this.selectedOperationTask.completedAt
        || this.selectedOperationTask.inputPerformedAt
        || this.selectedOperationTask.performedAt
      );
      if (existingEndDateTime && new Date(this.operationDateTime) > new Date(existingEndDateTime)) {
        this.utilityService.showWarn(this.t('errorMessages.taskStartDateCannotBeAfterEndDate', 'Start date cannot be after the task end date.'));
        return;
      }
      this.executeStartTask(this.selectedOperationTask, this.operationDateTime, this.operationRemark);
      return;
    }

    if (this.taskOperationType === 'end' && this.selectedOperationTask) {
      const existingStartDateTime = this.toDateTimeLocalInput(
        this.selectedOperationTask.inputStartedAt
        || this.selectedOperationTask.startedAt
      );
      if (existingStartDateTime && new Date(this.operationDateTime) < new Date(existingStartDateTime)) {
        this.utilityService.showWarn(this.t('errorMessages.taskEndDateCannotBeBeforeStartDate', 'End date cannot be before the task start date.'));
        return;
      }
      this.executeEndTask(this.selectedOperationTask, this.operationDateTime, this.operationRemark);
      return;
    }

    if (this.taskOperationType === 'completeAction' && this.selectedOperationAction) {
      this.executeCompleteTaskAction(this.selectedOperationAction, this.operationDateTime, this.operationRemark);
      return;
    }

    if (this.taskOperationType === 'jobStart' || this.taskOperationType === 'jobEnd') {
      this.executeDummyJobOperation();
    }
  }

  closeTaskOperationDialog(): void {
    this.taskOperationDialogVisible = false;
    this.taskOperationType = null;
    this.selectedOperationTask = null;
    this.selectedOperationAction = null;
    this.operationDateTime = '';
    this.operationRemark = '';
  }

  getTaskOperationDialogHeader(): string {
    if (this.taskOperationType === 'start') {
      return this.t('dialogs.startTask', 'Start Task');
    }
    if (this.taskOperationType === 'end') {
      return this.t('dialogs.endTask', 'End Task');
    }
    if (this.taskOperationType === 'completeAction') {
      return this.t('dialogs.completeAction', 'Complete Action');
    }
    if (this.taskOperationType === 'jobStart') {
      return this.t('dialogs.startJob', 'Start Job');
    }
    if (this.taskOperationType === 'jobEnd') {
      return this.t('dialogs.endJob', 'End Job');
    }
    return this.t('dialogs.taskOperation', 'Task Operation');
  }

  isTaskOperationSubmitLoading(): boolean {
    if (this.taskOperationType === 'start' && this.selectedOperationTask) {
      return this.isTaskStartLoading(this.selectedOperationTask);
    }
    if (this.taskOperationType === 'end' && this.selectedOperationTask) {
      return this.isTaskEndLoading(this.selectedOperationTask);
    }
    if (this.taskOperationType === 'completeAction') {
      return this.isCompletingAction;
    }
    return false;
  }

  private executeDummyJobOperation(): void {
    const messageKey = this.taskOperationType === 'jobStart' ? 'success.jobStarted' : 'success.jobEnded';
    const fallback = this.taskOperationType === 'jobStart' ? 'Job started successfully.' : 'Job ended successfully.';
    this.closeTaskOperationDialog();
    this.utilityService.showSuccess(this.t(messageKey, fallback));
  }

  private executeCompleteTaskAction(action: BookingTaskAction, dateTime: string, remark: string): void {
    if (this.isTaskActionCompleted(action) || !this.selectedPlanningRow?.id || this.isCompletingAction) {
      return;
    }

    if (!action?.id) {
      this.utilityService.showWarn(this.t('errorMessages.noDataFound', 'No data found'));
      return;
    }

    const payload = {
      dateTime: this.formatDateTimeForApi(dateTime),
      remark: remark || ''
    };

    this.isCompletingAction = true;
    this.bookingService.completeBookingTaskAction(action.id, payload).subscribe({
      next: () => {
        this.isCompletingAction = false;
        this.closeTaskOperationDialog();
        this.refreshExecutionDetailsAndKeepPopupState();
        this.utilityService.showSuccess(this.t('success.actionCompleted', 'Action completed successfully.'));
      },
      error: () => {
        this.isCompletingAction = false;
      }
    });
  }

  isTaskActionCompleted(action: BookingTaskAction): boolean {
    if (action?.inputCompletedAt || action?.completedAt) {
      return true;
    }
    return (action.status || '').toLowerCase() === 'completed';
  }

  private buildUniquePackingMaterials(): UniquePackingMaterial[] {
    const uniqueMap = new Map<string, UniquePackingMaterial>();
    const articles = this.selectedPlanningRow?.bookingRequest?.articles || [];

    articles.forEach((article) => {
      const packingMaterials = article?.article?.packingMaterials || [];
      packingMaterials.forEach((material) => {
        const itemNameCode = material?.item?.nameCode || '-';
        const requiredUom = material?.requiredUom || '-';
        const stockedUom = material?.stockedUom || '-';
        const key = `${itemNameCode}__${requiredUom}__${stockedUom}`;

        const requiredQty = Number(material?.requiredQty || 0);
        const stockedQty = Number(material?.stockedQty || 0);
        const existing = uniqueMap.get(key);

        if (existing) {
          existing.requiredQty += requiredQty;
          existing.stockedQty += stockedQty;
          return;
        }

        uniqueMap.set(key, {
          itemNameCode,
          requiredUom,
          stockedUom,
          requiredQty,
          stockedQty
        });
      });
    });

    return Array.from(uniqueMap.values());
  }

  private buildIssueSlipPrintHtml(): string {
    const generatedAt = new Date().toLocaleString();
    const rows = this.uniquePackingMaterials.map((row) => `
      <tr>
        <td>${this.escapeHtml(row.itemNameCode)}</td>
        <td>${this.escapeHtml(row.requiredUom)}</td>
        <td>${row.requiredQty}</td>
        <td>${this.escapeHtml(row.stockedUom)}</td>
        <td>${row.stockedQty}</td>
      </tr>
    `).join('');

    return `
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>${this.t('label.issueSlip', 'Issue Slip')}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; }
            h2 { margin: 0 0 8px 0; }
            .meta { margin-bottom: 12px; color: #334155; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; }
            th { background: #f1f5f9; }
          </style>
        </head>
        <body>
          <h2>${this.t('label.issueSlip', 'Issue Slip')}</h2>
          <div class="meta">${this.t('label.generatedAt', 'Generated At')}: ${generatedAt}</div>
          <table>
            <thead>
              <tr>
                <th>${this.t('label.item', 'Item')}</th>
                <th>${this.t('label.requiredUom', 'Required UOM')}</th>
                <th>${this.t('label.requiredQty', 'Required Qty')}</th>
                <th>${this.t('label.stockedUom', 'Stocked UOM')}</th>
                <th>${this.t('label.stockedQty', 'Stocked Qty')}</th>
              </tr>
            </thead>
            <tbody>
              ${rows}
            </tbody>
          </table>
        </body>
      </html>
    `;
  }

  private escapeHtml(value: string): string {
    return value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  private buildRoleWiseResourceSections(): void {
    const resources = this.selectedPlanningRow?.jobResources || [];
    const grouped = new Map<string, ResourceRoleSection>();

    resources.forEach((resource) => {
      const roleId = resource.roleId || '';
      if (!roleId) {
        return;
      }

      const assignmentData = resource.assignments || [];
      const qty = Number(resource.qty || 0);
      const prefilledAssignments = assignmentData.map((assignment) => {
        const empId = assignment?.employeeId || assignment?.employee?.id || null;
        const empName = assignment?.employee?.nameCode || '';
        return {
          employeeId: empId,
          employeeNameCode: empName,
          selectedEmployeeData: empId ? { id: empId, nameCode: empName } : null
        };
      });
      const employeePayload = this.buildEmployeePayload(roleId);
      const existing = grouped.get(roleId);
      if (existing) {
        existing.qty += qty;
        existing.assignments = [
          ...existing.assignments,
          ...prefilledAssignments
        ];
        const requiredLength = Math.max(existing.qty, existing.assignments.length);
        existing.qty = requiredLength;
        existing.assignments = Array.from({ length: requiredLength }, (_, idx) =>
          existing.assignments[idx] || { employeeId: null, employeeNameCode: '', selectedEmployeeData: null }
        );
        return;
      }

      const effectiveQty = Math.max(qty, prefilledAssignments.length);

      grouped.set(roleId, {
        roleId,
        roleName: resource.role?.nameCode || '-',
        qty: effectiveQty,
        employeePayload,
        collapsed: false,
        assignments: Array.from({ length: effectiveQty }, (_, idx) =>
          prefilledAssignments[idx] || { employeeId: null, employeeNameCode: '', selectedEmployeeData: null }
        )
      });
    });

    this.resourceRoleSections = Array.from(grouped.values()).filter((section) => section.qty > 0);
  }

  startTask(task: BookingTask): void {
    this.taskOperationType = 'start';
    this.selectedOperationTask = task;
    this.selectedOperationAction = null;
    this.operationDateTime = this.toDateTimeLocalInput(task?.inputStartedAt) || this.getCurrentDateTimeLocal();
    this.operationRemark = task?.remarks || '';
    this.taskOperationDialogVisible = true;
  }

  private executeStartTask(task: BookingTask, dateTime: string, remark: string): void {
    if (this.isTaskStarted(task) || this.isTaskEnded(task)) {
      return;
    }

    const taskId = task?.id;
    if (!taskId) {
      this.utilityService.showWarn(this.t('errorMessages.noDataFound', 'No data found'));
      return;
    }

    this.startingTaskIds.add(task.id);
    this.bookingService.startBookingTask(taskId, {
      dateTime: this.formatDateTimeForApi(dateTime),
      remark: remark || ''
    }).subscribe({
      next: () => {
        this.startingTaskIds.delete(task.id);
        this.closeTaskOperationDialog();
        this.refreshExecutionDetailsAndKeepPopupState();
        this.utilityService.showSuccess(this.t('success.taskStarted', 'Task started successfully.'));
      },
      error: () => {
        this.startingTaskIds.delete(task.id);
      }
    });
  }

  endTask(task: BookingTask): void {
    this.taskOperationType = 'end';
    this.selectedOperationTask = task;
    this.selectedOperationAction = null;
    this.operationDateTime = this.toDateTimeLocalInput(task?.inputCompletedAt)
      || this.toDateTimeLocalInput(task?.inputPerformedAt)
      || this.getCurrentDateTimeLocal();
    this.operationRemark = task?.remarks || '';
    this.taskOperationDialogVisible = true;
  }

  private executeEndTask(task: BookingTask, dateTime: string, remark: string): void {
    if (this.isTaskEnded(task)) {
      return;
    }

    const taskId = task?.id;
    if (!taskId) {
      this.utilityService.showWarn(this.t('errorMessages.noDataFound', 'No data found'));
      return;
    }

    this.endingTaskIds.add(task.id);
    this.bookingService.endBookingTask(taskId, {
      dateTime: this.formatDateTimeForApi(dateTime),
      remark: remark || ''
    }).subscribe({
      next: () => {
        this.endingTaskIds.delete(task.id);
        this.closeTaskOperationDialog();
        this.refreshExecutionDetailsAndKeepPopupState();
        this.utilityService.showSuccess(this.t('success.taskEnded', 'Task ended successfully.'));
      },
      error: () => {
        this.endingTaskIds.delete(task.id);
      }
    });
  }

  isTaskStartLoading(task: BookingTask): boolean {
    return this.startingTaskIds.has(task.id);
  }

  isTaskEndLoading(task: BookingTask): boolean {
    return this.endingTaskIds.has(task.id);
  }

  isTaskStarted(task: BookingTask): boolean {
    if (task.started || this.isTaskEnded(task) || task.inputStartedAt || task.startedAt) {
      return true;
    }
    const status = (task.status || '').toLowerCase();
    return status === 'in progress' || status === 'in-progress' || status === 'started' || status === 'inprogress';
  }

  isTaskEnded(task: BookingTask): boolean {
    if (task.ended || task.inputCompletedAt || task.completedAt) {
      return true;
    }
    const status = (task.status || '').toLowerCase();
    return status === 'completed' || status === 'complete' || status === 'ended' || status === 'done';
  }

  toggleRoleSection(sectionIndex: number): void {
    const section = this.resourceRoleSections[sectionIndex];
    if (section) {
      section.collapsed = !section.collapsed;
    }
  }

  isAssignResourceReadOnly(): boolean {
    const resources = this.selectedPlanningRow?.jobResources || [];
    return resources.some((resource) =>
      (resource.assignments || []).some((assignment) => !!assignment.employeeId)
    );
  }

  isTaskOperationReadOnly(): boolean {
    if (this.taskOperationType === 'start') {
      return !!(this.selectedOperationTask?.inputStartedAt || this.selectedOperationTask?.startedAt);
    }
    if (this.taskOperationType === 'end') {
      return !!(
        this.selectedOperationTask?.inputCompletedAt
        || this.selectedOperationTask?.completedAt
        || this.selectedOperationTask?.inputPerformedAt
        || this.selectedOperationTask?.performedAt
      );
    }
    if (this.taskOperationType === 'completeAction') {
      return !!(this.selectedOperationAction?.inputCompletedAt || this.selectedOperationAction?.completedAt);
    }
    return false;
  }

  private toDateTimeLocalInput(value: string | null | undefined): string {
    const normalized = (value || '').trim();
    if (!normalized) {
      return '';
    }

    return normalized.replace(' ', 'T').slice(0, 16);
  }

  private formatDateTimeForApi(dateTime: string): string {
    const normalized = (dateTime || '').trim();
    if (!normalized) {
      return '';
    }
    // Ensure seconds are present before parsing (datetime-local gives "YYYY-MM-DDTHH:mm")
    const withSeconds = normalized.length === 16 ? `${normalized}:00` : normalized;
    const date = new Date(withSeconds);
    return isNaN(date.getTime()) ? withSeconds : date.toISOString();
  }

  private getCurrentDateTimeLocal(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = `${now.getMonth() + 1}`.padStart(2, '0');
    const day = `${now.getDate()}`.padStart(2, '0');
    const hours = `${now.getHours()}`.padStart(2, '0');
    const minutes = `${now.getMinutes()}`.padStart(2, '0');
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  }

  private initializeIssueSlipActionItems(): void {
    this.issueSlipActionItems = [
      {
        label: this.t('buttons.print', 'Print'),
        icon: 'pi pi-print',
        command: () => this.printIssueSlip()
      },
      {
        label: this.t('buttons.savePdf', 'Save PDF'),
        icon: 'pi pi-file-pdf',
        command: () => this.saveIssueSlipAsPdf()
      }
    ];
  }

  hasTasks(): boolean {
    return Array.isArray(this.selectedPlanningRow?.bookingTask) && this.selectedPlanningRow!.bookingTask!.length > 0;
  }

  onTablePayload(payload: any): void {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }

  addData(): void {
    const navInfo = {
      master: 'non-transport-job-planning',
      initialValue: {},
      returnUrl: this.router.url
    };

    this.router.navigate(['/operations/non-transport-job-planning/add'], {
      info: navInfo,
      state: { info: navInfo }
    });
  }

  private setToolbarPermissions(): void {
    const permissions = this.roleManagementService.getPermissionsForComponent(this.moduleName, this.componentName);
    this.showView = false
    this.showAdd = false;
    this.showEdit = false;
    this.showDelete = false;
    this.showPlanning = permissions.includes('write');
  }

  private getData(payload: any): void {
    const apiPayload = {
      page: payload.page,
      limit: payload.limit,
      ...(payload.search ? { search: { name: payload.search } } : {}),
      sortBy: payload.sortBy || 'createdAt',
      sortOrder: payload.sortOrder || 'desc',
      ...(payload.filters ? { filters: payload.filters } : {}),
      filters: { jobType: 'NON_TRANSPORT', status: { in: ['Due','In_Progress','Completed'] } }
    };

    this.bookingService.getAllBookingExecutionPlan(apiPayload).subscribe((response) => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

}

