import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { VENDOR_ENDPOINTS, EMPLOYEE_ENDPOINTS } from '@/apiEndPoint';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { BookingService } from '@/pages/booking-request/services/booking.service';
import { environment } from 'src/environment/environment';
import {
  BookingJobRow,
  JobResource,
  ResourceRoleSection,
  VendorOptionData,
  VendorTeamMember
} from './non-transport-job-execution.models';

interface UnifiedCrewRow {
  type: 'OWN' | 'PARTNER' | null;
  roleId: string | null;
  roleName: string;
  employeeId: string | null;
  employeeNameCode: string;
  selectedEmployeeData: { id: string; nameCode: string } | null;
  employeePayload: object;
  phoneNumber: string;
  vendorTeamId: string | null;
  memberName: string;
  mobile: string;
}

@Component({
  selector: 'app-crew-assignment-execution',
  standalone: true,
  imports: [CommonModule, FormsModule, ButtonModule, CheckboxModule, DialogModule, TableModule, TooltipModule, LazyDropdownComponent],
  templateUrl: './crew-assignment-execution.component.html'
})
export class CrewAssignmentExecutionComponent implements OnChanges {
  private bookingService = inject(BookingService);
  private utilityService = inject(UtilityService);
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  @Input() visible = false;
  @Input() selectedPlanningRow: BookingJobRow | null = null;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() closed = new EventEmitter<void>();
  @Output() refreshed = new EventEmitter<void>();

  readonly employeeEndpoint = environment.baseUrls.api + EMPLOYEE_ENDPOINTS.GET_ALL;
  readonly vendorEndpoint = environment.baseUrls.api + VENDOR_ENDPOINTS.GET_ALL;

  resourceRoleSections: ResourceRoleSection[] = [];
  useOwn = false;
  usePartner = false;
  selectedVendorId: string | null = null;
  selectedVendorData: VendorOptionData | null = null;
  crewRows: UnifiedCrewRow[] = [];
  isSubmittingResources = false;

  readonly vendorPayload = {
    sortBy: 'nameCode',
    sortOrder: 'asc',
    include: {
      vendorTeams: {
        select: {
          firstName: true,
          lastName: true,
          id: true,
          roleId: true,
          mobile: true,
          teamMember: true
        }
      },
      vendorTypes: { include: { type: { select: { codeValue: true } } } },
      status: { select: { codeValue: true } }
    },
    filters: {
      vendorTypes: { some: { type: { codeValue: 'Packing Services' } } },
      status: { codeValue: 'Approved' }
    }
  };

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['selectedPlanningRow'] || changes['visible']) {
      this.resetDialog();
    }
  }

  private resetDialog(): void {
    this.buildRoleWiseResourceSections();
    this.selectedVendorId = null;
    this.selectedVendorData = null;
    if (this.resourceRoleSections.length > 0) {
      this.useOwn = true;
      this.usePartner = false;
      this.crewRows = [this.createEmptyOwnRow()];
    } else {
      this.useOwn = false;
      this.usePartner = false;
      this.crewRows = [];
    }
  }

  close(): void {
    this.visible = false;
    this.visibleChange.emit(false);
    this.closed.emit();
  }

  printDialog(): void {
    window.print();
  }

  // ---- Checkbox handlers ----

  onUseOwnChange(): void {
    if (this.useOwn) {
      const partnerRows = this.crewRows.filter(r => r.type === 'PARTNER');
      this.crewRows = [this.createEmptyOwnRow(), ...partnerRows];
    } else {
      this.crewRows = this.crewRows.filter(r => r.type !== 'OWN');
    }
  }

  onUsePartnerChange(): void {
    if (this.usePartner) {
      this.crewRows = [...this.crewRows, this.createEmptyPartnerRow()];
    } else {
      this.crewRows = this.crewRows.filter(r => r.type !== 'PARTNER');
      this.selectedVendorId = null;
      this.selectedVendorData = null;
    }
  }

  // ---- Row type change ----

  onRowTypeChange(rowIndex: number, type: 'OWN' | 'PARTNER'): void {
    const updated: UnifiedCrewRow = type === 'OWN'
      ? {
          type: 'OWN',
          roleId: null,
          roleName: '',
          employeeId: null,
          employeeNameCode: '',
          selectedEmployeeData: null,
          employeePayload: this.buildEmployeePayload(null),
          phoneNumber: '',
          vendorTeamId: null,
          memberName: '',
          mobile: ''
        }
      : {
          type: 'PARTNER',
          roleId: null,
          roleName: '',
          employeeId: null,
          employeeNameCode: '',
          selectedEmployeeData: null,
          employeePayload: {},
          phoneNumber: '',
          vendorTeamId: null,
          memberName: '',
          mobile: ''
        };
    this.crewRows = this.crewRows.map((r, i) => i === rowIndex ? updated : r);
  }

  // ---- OWN role change ----

  onRowRoleChange(rowIndex: number, roleId: string): void {
    const effectiveRoleId = roleId || null;
    const section = effectiveRoleId ? this.resourceRoleSections.find(s => s.roleId === effectiveRoleId) : null;
    this.crewRows = this.crewRows.map((r, i) => {
      if (i !== rowIndex || r.type !== 'OWN') return r;
      return {
        ...r,
        roleId: effectiveRoleId,
        roleName: section?.roleName || '',
        employeePayload: this.buildEmployeePayload(effectiveRoleId),
        employeeId: null,
        employeeNameCode: '',
        selectedEmployeeData: null,
        phoneNumber: ''
      };
    });
  }

  // ---- OWN employee ----

  onEmployeeSelected(rowIndex: number, employeeId: string): void {
    if (!employeeId) {
      this.crewRows = this.crewRows.map((r, i) =>
        i === rowIndex ? { ...r, employeeId: null, employeeNameCode: '', selectedEmployeeData: null, phoneNumber: '' } : r
      );
      return;
    }
    const isDuplicate = this.crewRows.some((r, i) =>
      r.type === 'OWN' && !!r.employeeId && r.employeeId === employeeId && i !== rowIndex
    );
    if (isDuplicate) {
      this.utilityService.showWarn(this.t('errorMessages.duplicateEmployeeInAssignResource', 'Duplicate employee found. Each row must have a different employee.'));
      this.crewRows = this.crewRows.map((r, i) =>
        i === rowIndex ? { ...r, employeeId: null, employeeNameCode: '', selectedEmployeeData: null } : r
      );
      return;
    }
    this.crewRows = this.crewRows.map((r, i) => i === rowIndex ? { ...r, employeeId } : r);
  }

  onEmployeeOptionSelect(rowIndex: number, option: { id: string; nameCode: string; phoneNumber?: string } | null): void {
    const row = this.crewRows[rowIndex];
    if (!row || row.type !== 'OWN') return;
    if (option !== null && option?.id !== row.employeeId) return;
    this.crewRows = this.crewRows.map((r, i) =>
      i === rowIndex
        ? {
            ...r,
            selectedEmployeeData: option ? { id: option.id, nameCode: option.nameCode } : null,
            employeeNameCode: option?.nameCode || '',
            phoneNumber: option?.phoneNumber || ''
          }
        : r
    );
  }

  // ---- PARTNER team member ----

  onVendorSelected(vendorId: string): void {
    this.selectedVendorId = vendorId || null;
    this.selectedVendorData = null;
    this.crewRows = this.crewRows.map(r =>
      r.type === 'PARTNER' ? { ...r, vendorTeamId: null, memberName: '', mobile: '' } : r
    );
  }

  onVendorOptionSelect(option: VendorOptionData | null): void {
    if (option !== null && option?.id !== this.selectedVendorId) return;
    this.selectedVendorData = option;
    this.prefillPartnerRows();
  }

  onRowVendorTeamMemberChange(rowIndex: number, memberId: string): void {
    const member = (this.selectedVendorData?.vendorTeams || []).find(m => m.id === memberId);
    this.crewRows = this.crewRows.map((r, i) =>
      i === rowIndex && r.type === 'PARTNER'
        ? { ...r, vendorTeamId: memberId || null, memberName: member ? this.formatVendorTeamMember(member) : '', mobile: member?.mobile || '' }
        : r
    );
  }

  getAvailableVendorTeamMembers(rowIndex: number): VendorTeamMember[] {
    const allMembers = this.selectedVendorData?.vendorTeams || [];
    const current = this.crewRows[rowIndex];
    const usedIds = new Set(
      this.crewRows
        .filter((r, i) => r.type === 'PARTNER' && i !== rowIndex && !!r.vendorTeamId)
        .map(r => r.vendorTeamId!)
    );
    return allMembers.filter(m => !usedIds.has(m.id) || m.id === current?.vendorTeamId);
  }

  // ---- Add / Delete rows ----

  addCrewRow(): void {
    const defaultType = this.useOwn ? 'OWN' : (this.usePartner ? 'PARTNER' : null);
    if (defaultType === 'PARTNER') {
      this.crewRows = [...this.crewRows, this.createEmptyPartnerRow()];
    } else {
      this.crewRows = [...this.crewRows, this.createEmptyOwnRow()];
    }
  }

  deleteCrewRow(rowIndex: number): void {
    if (this.crewRows.length <= 1) return;
    this.crewRows = this.crewRows.filter((_, i) => i !== rowIndex);
  }

  // ---- Role / Type options ----

  getTypeOptions(): { label: string; value: 'OWN' | 'PARTNER' }[] {
    const options: { label: string; value: 'OWN' | 'PARTNER' }[] = [];
    if (this.useOwn) options.push({ label: this.t('label.own', 'Own'), value: 'OWN' });
    if (this.usePartner) options.push({ label: this.t('label.partner', 'Partner'), value: 'PARTNER' });
    return options;
  }

  getRoleOptions(): { roleId: string; roleName: string }[] {
    return this.resourceRoleSections.map(s => ({ roleId: s.roleId, roleName: s.roleName }));
  }

  getInstructions(): string {
    const orderInstructions = this.selectedPlanningRow?.bookingRequest?.instructions || [];
    const jobInstructions = this.selectedPlanningRow?.jobInstructions || [];
    const values = [
      ...orderInstructions.map((item) => item.description || item.instructionName || ''),
      ...jobInstructions.map((item) => item.description || item.instruction?.nameCode || '')
    ].filter(Boolean);
    return values.length ? values.join(', ') : '-';
  }

  getTotalPackingSize(): string {
    const volume = this.selectedPlanningRow?.bookingRequest?.totalVolume ?? this.selectedPlanningRow?.totalVolume;
    return volume !== null && volume !== undefined ? `${volume} CFT` : '-';
  }

  canSubmitAssignedResources(): boolean {
    if (!this.useOwn && !this.usePartner) return false;
    if (this.crewRows.length === 0) return false;
    if (this.usePartner && !this.selectedVendorId) return false;
    return this.crewRows.every(row => {
      if (row.type === 'OWN') return !!row.employeeId;
      if (row.type === 'PARTNER') return !!row.vendorTeamId;
      return false;
    });
  }

  submitAssignedResources(): void {
    if (!this.selectedPlanningRow?.id) {
      this.utilityService.showWarn(this.t('errorMessages.noDataFound', 'No data found'));
      return;
    }
    if (!this.canSubmitAssignedResources()) {
      this.utilityService.showWarn(this.t('errorMessages.allEmployeesMustBeAssigned', 'All employee rows must be filled before submitting.'));
      return;
    }

    const ownRows = this.crewRows.filter(r => r.type === 'OWN');
    const partnerRows = this.crewRows.filter(r => r.type === 'PARTNER');
    const submissions: { payload: object }[] = [];

    if (ownRows.length > 0) {
      const employeeDetails = ownRows
        .filter(r => !!r.employeeId)
        .map(r => ({ roleId: r.roleId, employeeId: r.employeeId }));
      submissions.push({ payload: { employeeDetails } });
    }
    if (partnerRows.length > 0 && this.selectedVendorId) {
      const vendorTeamDetails = partnerRows
        .filter(r => !!r.vendorTeamId)
        .map(r => ({ roleId: r.roleId, vendorTeamId: r.vendorTeamId }));
      submissions.push({ payload: { resourceType: 'PARTNER', vendorId: this.selectedVendorId, vendorTeamDetails } });
    }

    this.isSubmittingResources = true;
    this.executeSubmissions(submissions, 0);
  }

  private executeSubmissions(submissions: { payload: object }[], index: number): void {
    if (index >= submissions.length) {
      this.isSubmittingResources = false;
      this.utilityService.showSuccess(this.t('success.resourceAssigned', 'Resource assigned successfully.'));
      this.refreshed.emit();
      return;
    }
    this.bookingService.assignResourcesToBookingJob(this.selectedPlanningRow!.id, submissions[index].payload).subscribe({
      next: () => this.executeSubmissions(submissions, index + 1),
      error: () => { this.isSubmittingResources = false; }
    });
  }

  buildEmployeePayload(roleId: string | null): object {
    return {
      ...(roleId ? { filters: { roleId } } : {}),
      select: { id: true, nameCode: true, phoneNumber:true, fullName:true },
      sortBy: 'nameCode',
      sortOrder: 'asc'
    };
  }

  private buildRoleWiseResourceSections(): void {
    const resources = this.selectedPlanningRow?.jobResources || [];
    const grouped = new Map<string, ResourceRoleSection>();

    resources.forEach((resource: JobResource) => {
      const roleId = resource.roleId || '';
      if (!roleId) return;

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
      const existing = grouped.get(roleId);
      if (existing) {
        existing.qty += qty;
        existing.assignments = [...existing.assignments, ...prefilledAssignments];
        const requiredLength = Math.max(existing.qty, existing.assignments.length);
        existing.qty = requiredLength;
        existing.assignments = Array.from({ length: requiredLength }, (_, idx) =>
          existing.assignments[idx] || { employeeId: null, employeeNameCode: '', selectedEmployeeData: null }
        );
        return;
      }
      const effectiveQty = Math.max(qty, prefilledAssignments.length, 1);
      grouped.set(roleId, {
        roleId,
        roleName: resource.role?.nameCode || '-',
        qty: effectiveQty,
        employeePayload: this.buildEmployeePayload(roleId),
        collapsed: false,
        assignments: Array.from({ length: effectiveQty }, (_, idx) =>
          prefilledAssignments[idx] || { employeeId: null, employeeNameCode: '', selectedEmployeeData: null }
        )
      });
    });

    this.resourceRoleSections = Array.from(grouped.values()).filter(s => s.qty > 0);
  }

  private buildOwnRowsFromSections(): UnifiedCrewRow[] {
    return this.resourceRoleSections.flatMap(section =>
      section.assignments.map(assignment => ({
        type: 'OWN' as const,
        roleId: section.roleId,
        roleName: section.roleName,
        employeeId: assignment.employeeId,
        employeeNameCode: assignment.employeeNameCode || '',
        selectedEmployeeData: assignment.selectedEmployeeData ?? null,
        employeePayload: this.buildEmployeePayload(section.roleId),
        phoneNumber: '',
        vendorTeamId: null,
        memberName: '',
        mobile: ''
      }))
    );
  }

  private createEmptyOwnRow(): UnifiedCrewRow {
    return {
      type: 'OWN',
      roleId: null,
      roleName: '',
      employeeId: null,
      employeeNameCode: '',
      selectedEmployeeData: null,
      employeePayload: this.buildEmployeePayload(null),
      phoneNumber: '',
      vendorTeamId: null,
      memberName: '',
      mobile: ''
    };
  }

  private createEmptyPartnerRow(): UnifiedCrewRow {
    return {
      type: 'PARTNER',
      roleId: null,
      roleName: '',
      employeeId: null,
      employeeNameCode: '',
      selectedEmployeeData: null,
      employeePayload: {},
      phoneNumber: '',
      vendorTeamId: null,
      memberName: '',
      mobile: ''
    };
  }

  private prefillPartnerRows(): void {
    if (!this.selectedVendorData?.vendorTeams?.length) return;
    const usedIds = new Set<string>();
    this.crewRows = this.crewRows.map(row => {
      if (row.type !== 'PARTNER') return row;
      const match = (this.selectedVendorData?.vendorTeams || []).find(m => !usedIds.has(m.id));
      if (!match) return { ...row, vendorTeamId: null, memberName: '', mobile: '' };
      usedIds.add(match.id);
      return { ...row, vendorTeamId: match.id, memberName: this.formatVendorTeamMember(match), mobile: match.mobile || '' };
    });
  }

  formatVendorTeamMember(member: VendorTeamMember): string {
    const name = `${member.firstName || ''} ${member.lastName || ''}`.trim();
    return name || member.teamMember || member.id;
  }
}
