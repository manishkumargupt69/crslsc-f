import { CommonModule } from '@angular/common';
import { Component, OnDestroy, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { InputTextModule } from 'primeng/inputtext';
import { RadioButtonModule } from 'primeng/radiobutton';
import { InputNumberModule } from 'primeng/inputnumber';
import { Table, TableModule, TablePageEvent } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { FleetService } from '../../fleet.service';
import { TripAdvanceService } from '../tripAdvanceService';

type AdvanceGoOn = 'NEXT_TRIP' | 'PREVIOUS_TRIP' | null;

interface SubAdvanceTypeRow {
  id?: string;
  subAdvType: string;
  withoutTripAllow: boolean;
  advanceGoOn: AdvanceGoOn;
  budgeted: boolean;
  perDayApproveLimit: number | null;
  editing: boolean;
}

@Component({
  selector: 'app-sub-advance-type-form',
  standalone: true,
  imports: [CommonModule, DialogModule, DropdownModule, TableModule, ButtonModule, InputTextModule, FormsModule, CheckboxModule, RadioButtonModule, ConfirmDialogModule, InputNumberModule, TooltipModule],
  templateUrl: './sub-advance-type-form.component.html',
  styleUrl: './sub-advance-type-form.component.scss'
})
export class SubAdvanceTypeFormComponent implements OnDestroy {
  @ViewChild('dataTable') dataTable!: Table;

  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private fleetService = inject(FleetService);
  private tripAdvanceService = inject(TripAdvanceService);
  private utilityService = inject(UtilityService);
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  isEditMode = false;
  viewOnly = false;
  loading = true;
  showDeleteDialog = false;
  deleteTarget: SubAdvanceTypeRow | null = null;
  editingSubAdvanceType: SubAdvanceTypeRow | null = null;
  advanceTypeOptions: any[] = [];
  selectedSubAdvanceTypes: SubAdvanceTypeRow[] = [];
  private returnUrl = '/masterData/fleet/trip-advance-master';
  model: { advanceTypeId: string; subAdvTypes: SubAdvanceTypeRow[] } = {
    advanceTypeId: '',
    subAdvTypes: []
  };
  readonly advanceGoOnOptions: { labelKey: string; fallback: string; value: AdvanceGoOn }[] = [
    { labelKey: 'label.nextTrip', fallback: 'Next Trip', value: 'NEXT_TRIP' },
    { labelKey: 'label.previousTrip', fallback: 'Previous Trip', value: 'PREVIOUS_TRIP' }
  ];

  ngOnInit(): void {
    this.returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') || this.returnUrl;
    const nav = window.history.state;
    if (nav?.viewOnly) {
      this.viewOnly = true;
    }
    if (nav?.row?.id) {
      this.model.advanceTypeId = nav.row.id;
      this.isEditMode = true;
    }
    this.loadAdvanceTypeOptions();
  }
  loadAdvanceTypeOptions(): void {
    const payload = {
      page: 1,
      limit: 25,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      include: { subAdvTypes: true, advanceType: { select: { codeValue: true } } }
    };
    this.fleetService.getTripAdvanceMaster(payload).subscribe((response: any) => {
      this.advanceTypeOptions = (response?.data?.data || []).map((item: any) => ({
        id: item.id,
        advanceType: item.advanceType,
        advanceTypeName: item.advanceType?.codeValue || '',
        subAdvTypes: item.subAdvTypes || []
      }));
      this.loading = false;
      if (this.model.advanceTypeId) {
        this.onAdvanceTypeChange();
      }
    });
  }
  onAdvanceTypeDropdownTypeahead(event: any): void {
    const searchTerm = event?.filter ?? '';
    const payload = {
      page: 1,
      limit: 25,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      search: searchTerm ? { advanceType: searchTerm } : {},
      include: { subAdvTypes: true }
    };
    this.fleetService.getTripAdvanceMaster(payload).subscribe((response: any) => {
      this.advanceTypeOptions = (response?.data?.data || []).map((item: any) => ({
        id: item.id,
        advanceType: item.advanceType,
        advanceTypeName: item.advanceType?.codeValue || '',
        subAdvTypes: item.subAdvTypes || []
      }));
    });
  }
  onAdvanceTypeChange(): void {
    if (!this.model.advanceTypeId) {
      this.selectedSubAdvanceTypes = [];
      this.editingSubAdvanceType = null;
      return;
    }
    this.refreshSubAdvanceTypes();
  }
  refreshSubAdvanceTypes(): void {
    const payload = {
      include: {
        subAdvTypes: {
          where: {
            deleted: false
          }
        }
      }
    };
    this.tripAdvanceService.detailTripAdvance(this.model.advanceTypeId, payload).subscribe((response: any) => {
      const subAdvTypes = response?.data?.data?.subAdvTypes || [];
      this.selectedSubAdvanceTypes = subAdvTypes.map((sub: any) => this.mapSubAdvanceType(sub));
      this.model.subAdvTypes = this.selectedSubAdvanceTypes.map((sub) => ({ ...sub }));
      this.editingSubAdvanceType = null;
    });
  }
  addNewSubAdvanceTypeRow(): void {
    if (this.viewOnly) {
      return;
    }
    if (this.selectedSubAdvanceTypes.length > 0) {
      const last = this.selectedSubAdvanceTypes[this.selectedSubAdvanceTypes.length - 1];
      if (!last.subAdvType?.trim()) {
        this.utilityService.showWarn(
          this.t('errorMessages.subAdvanceTypeAddValidation', 'Please fill all fields in the current row before adding a new one.')
        );
        return;
      }
    }
    const newSubAdvanceType = this.getEmptySubAdvanceTypeRow();
    this.selectedSubAdvanceTypes = [...this.selectedSubAdvanceTypes, newSubAdvanceType];
    this.editingSubAdvanceType = newSubAdvanceType;
    if (this.dataTable && this.selectedSubAdvanceTypes) {
      setTimeout(() => {
        const totalRecords = this.selectedSubAdvanceTypes.length;
        const rows = this.dataTable.rows || 10;
        const lastPage = Math.max(Math.ceil(totalRecords / rows) - 1, 0);
        const event: TablePageEvent = { first: lastPage * rows, rows };
        this.dataTable.reset();
        setTimeout(() => { this.dataTable.onPageChange(event); }, 50);
      }, 100);
    }
  }
  editSubAdvanceTypeRow(sub: SubAdvanceTypeRow): void {
    if (this.viewOnly) {
      return;
    }
    sub.editing = true;
    this.editingSubAdvanceType = sub;
  }
  onWithoutTripChange(sub: SubAdvanceTypeRow): void {
    if (!sub.withoutTripAllow) {
      sub.advanceGoOn = null;
    }
  }
  saveSubAdvanceTypeEdit(sub: SubAdvanceTypeRow): void {
    if (!sub.subAdvType?.trim()) {
      this.utilityService.showWarn(
        this.t('errorMessages.subAdvanceTypeRequired', 'Please enter a sub advance type.')
      );
      return;
    }
    if (sub.withoutTripAllow && !sub.advanceGoOn) {
      this.utilityService.showWarn(
        this.t('errorMessages.advanceGoOnRequired', 'Please select Next Trip or Previous Trip when Without Trip is allowed.')
      );
      return;
    }
    const nameToCheck = sub.subAdvType.trim().toLowerCase();
    const isDuplicate = this.selectedSubAdvanceTypes.some((row) => row !== sub && row.subAdvType?.trim().toLowerCase() === nameToCheck);
    if (isDuplicate) {
      this.utilityService.showWarn(
        this.t('errorMessages.subAdvanceTypeDuplicate', 'Duplicate sub advance type is not allowed.')
      );
      return;
    }
    const payload = this.buildSubAdvanceTypePayload(sub);
    const request$ = sub.id
      ? this.tripAdvanceService.updateSubAdvanceType(sub.id, payload)
      : this.tripAdvanceService.addSubAdvanceType(payload);
    request$.subscribe((response: any) => {
      sub.editing = false;
      this.editingSubAdvanceType = null;
      this.utilityService.showSuccess(response?.message);
      this.refreshSubAdvanceTypes();
    });
  }
  cancelSubAdvanceTypeEdit(sub: SubAdvanceTypeRow): void {
    if (!sub.id) {
      this.selectedSubAdvanceTypes = this.selectedSubAdvanceTypes.filter((row) => row !== sub);
    } else {
      sub.editing = false;
    }
    this.editingSubAdvanceType = null;
  }
  confirmDeleteSubAdvanceTypeRow(sub: SubAdvanceTypeRow): void {
    if (this.viewOnly) {
      return;
    }
    this.deleteTarget = sub;
    this.showDeleteDialog = true;
  }
  handleDeleteConfirmed(): void {
    if (!this.deleteTarget) {
      return;
    }
    this.deleteSubAdvanceTypeRow(this.deleteTarget);
    this.showDeleteDialog = false;
    this.deleteTarget = null;
  }
  handleDeleteCancelled(): void {
    this.showDeleteDialog = false;
    this.deleteTarget = null;
  }
  deleteSubAdvanceTypeRow(sub: SubAdvanceTypeRow): void {
    if (sub.id) {
      this.fleetService.deleteTripAdvanceSubType([sub.id]).subscribe((response: any) => {
        this.selectedSubAdvanceTypes = this.selectedSubAdvanceTypes.filter((row) => row !== sub);
        this.refreshSubAdvanceTypes();
      });
    } else {
      this.selectedSubAdvanceTypes = this.selectedSubAdvanceTypes.filter((row) => row !== sub);
    }
  }
  goBack(): void {
    this.router.navigateByUrl(this.returnUrl);
  }
  getEmptySubAdvanceTypeRow(): SubAdvanceTypeRow {
    return {
      subAdvType: '',
      withoutTripAllow: false,
      advanceGoOn: null,
      budgeted: false,
      perDayApproveLimit: null,
      editing: true
    };
  }
  private mapSubAdvanceType(sub: any): SubAdvanceTypeRow {
    return {
      id: sub.id,
      subAdvType: sub.subAdvType || '',
      withoutTripAllow: !!sub.withoutTripAllow,
      advanceGoOn: sub.withoutTripAllow ? (sub.previousTripAdvance ? 'PREVIOUS_TRIP' : 'NEXT_TRIP') : null,
      budgeted: !!sub.budgeted,
      perDayApproveLimit: sub.perDayApproveLimit ?? null,
      editing: false
    };
  }
  private buildSubAdvanceTypePayload(sub: SubAdvanceTypeRow) {
    return {
      advanceTypeId: this.model.advanceTypeId,
      subAdvType: sub.subAdvType,
      withoutTripAllow: !!sub.withoutTripAllow,
      previousTripAdvance: !!sub.withoutTripAllow && sub.advanceGoOn === 'PREVIOUS_TRIP',
      nextTripAdv: !!sub.withoutTripAllow && sub.advanceGoOn === 'NEXT_TRIP',
      budgeted: !!sub.budgeted,
      perDayApproveLimit: sub.perDayApproveLimit ?? 0
    };
  }
  ngOnDestroy(): void {
    window.removeEventListener('resize', () => { });
  }
}