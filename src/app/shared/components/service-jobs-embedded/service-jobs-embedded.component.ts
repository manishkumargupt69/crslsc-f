import { TranslationService } from '@/core/i18n/translation.service';

import { Component, OnInit, Input, Output, EventEmitter, OnChanges, SimpleChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { TableModule } from 'primeng/table';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { CheckboxModule } from 'primeng/checkbox';
import { InputNumberModule } from 'primeng/inputnumber';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { BookingService } from '@/pages/booking-request/services/booking.service';
import { JOB_ENDPOINTS, QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { environment } from 'src/environment/environment';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';

@Component({
  selector: 'app-service-jobs-embedded',
  templateUrl: './service-jobs-embedded.component.html',
  styleUrls: ['./service-jobs-embedded.component.scss'],
  standalone: true,
  providers: [ConfirmationService],
  imports: [
    CommonModule,
    CardModule,
    ButtonModule,
    TooltipModule,
    TableModule,
    FormsModule,
    DialogModule,
    DropdownModule,
    CheckboxModule,
    InputNumberModule,
    ConfirmDialogModule,
    LazyDropdownComponent,
  ]
})

export class ServiceJobsEmbeddedComponent {
readonly translationService = inject(TranslationService);
readonly t = this.translationService.translate.bind(this.translationService);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly confirmationService = inject(ConfirmationService);

  jobTableDragIndex: number | null = null;
  jobTableDragging: number | null = null;
  dragOverRow: number | null = null;
  @Input() bookingJobs: any[] = [];
  @Input() isConfirmed: boolean = false;
  @Input() targetBookingId: string | null = null;
  @Input() isReadOnly: boolean = false;
  @Output() navigateToStep = new EventEmitter<number>();
  @Output() bookingJobsChange = new EventEmitter<any[]>();
  @Output() refreshJobDetails = new EventEmitter<void>();
  private readonly bookingService = inject(BookingService);
  bookingJobsTable: any[] = [];
  expandedTask: number | null = null;
  expandedLeg: number | null = null;
  showAddJobDialog: boolean = false;
  jobOptions: Array<{ label: string; value: string; data: any }> = [];
  isJobOptionsLoading = false;
  geoTypeOptions: Array<{ label: string; value: string; id?: string; data?: any }> = [];
  isGeoTypeOptionsLoading = false;

  addJobFormData: any = this.getDefaultAddJobFormData();

  show: boolean = false;

  initialStatusesByIndex: string[] = [];

  ngOnInit(): void {
    if (this.isReadOnly) {
      this.bookingJobsTable = this.bookingJobs.length > 0 ? this.bookingJobs : [];
      return;
    }
    this.bookingJobsTable = this.bookingJobs.length > 0 ? this.bookingJobs : [];
    this.captureInitialStatuses();
    this.loadGeoTypeOptions();
  }

  captureInitialStatuses(): void {
    if (this.bookingJobsTable && this.bookingJobsTable.length > 0) {
      this.initialStatusesByIndex = this.bookingJobsTable.map((job, idx) => {
        return job.status || (idx === 0 ? 'Due' : 'Not_Due');
      });
    } else {
      this.initialStatusesByIndex = [];
    }
  }

  canShuffleJob(row: any): boolean {
    if (this.isReadOnly) return false;
    if (!row || !row.status) return true;
    const status = (row.status || '').toString().trim();
    return status === 'Due' || status === 'Not_Due';
  }

  getNormalizedGcId(row: any): string | null {
    if (!row) return null;
    const id = row.gcId ?? row.gc_id ?? row.gc?.id ?? null;
    return id ? String(id).trim() : null;
  }

  canShuffleBetween(rowA: any, rowB: any): boolean {
    if (!rowA || !rowB) return false;
    if (!this.canShuffleJob(rowA) || !this.canShuffleJob(rowB)) return false;
    const gcA = this.getNormalizedGcId(rowA);
    const gcB = this.getNormalizedGcId(rowB);
    return gcA === gcB;
  }

  updateBookingJobs() {
    if (!this.initialStatusesByIndex || this.initialStatusesByIndex.length !== this.bookingJobsTable.length) {
      this.captureInitialStatuses();
    this.loadGeoTypeOptions();
    }
    this.bookingJobsTable.forEach((job, idx) => {
      if (this.initialStatusesByIndex[idx]) {
        job.status = this.initialStatusesByIndex[idx];
      }
    });
    const updated = [...this.bookingJobsTable];
    this.bookingJobsChange.emit(updated);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (this.isReadOnly) {
      if (changes['bookingJobs']) {
        this.bookingJobsTable = this.bookingJobs.length > 0 ? this.bookingJobs : [];
      }
      return;
    }
    if (changes['bookingJobs']) {
      this.bookingJobsTable = this.bookingJobs.length > 0 ? this.bookingJobs : [];
      if (changes['bookingJobs'].firstChange || !this.initialStatusesByIndex.length) {
        this.captureInitialStatuses();
        this.loadGeoTypeOptions();
      } else {
        this.updateBookingJobs();
      }
      this.updateTargetLineOptions();
    }
  }

  jobLazyEndpoint: string = JOB_ENDPOINTS.GET_ALL;
  jobLazyPayload: any = this.buildJobLazyPayload(false);

  geoTypeLazyEndpoint: string = QUICK_CODE_ENDPOINTS.GET_ALL;
  readonly geoTypeLazyPayload: any = {
    filters: { codeType: 'Geo' },
    sortBy: 'codeValue',
    sortOrder: 'asc'
  };

  locationLazyEndpoint: string = '';
  locationLazyPayload: any = {};
  locationLazyOptionLabel: string = 'name';
  locationLazyOptionValue: string = 'name';
  locationLazyLabelField: string = 'name';

  buildJobLazyPayload(isLinehaul: boolean): any {
    return {
      sortBy: 'jobName.nameCode',
      sortOrder: 'asc',
      include: { jobName: true, service: true, subService: true, TaskMaster: true },
      filters: {
        jobName: isLinehaul
          ? { linehaul: true }
          : { delivery: false, pickupAndDelivery: false, pickup: false }
      }
    };
  }

  onJobSelect(selected: any): void {
    this.addJobFormData.selectedJob = selected || null;
    this.addJobFormData.jobId = selected?.id || null;
    this.addJobFormData.mandatory = !!(selected?.jobName?.mandatory ?? selected?.mandatory ?? false);
    const duration = Number(selected?.timeDuration ?? selected?.jobName?.timeDuration ?? 0) || 0;
    this.addJobFormData.transitTime = duration;
    this.addJobFormData.transitTime1 = duration;
  }

  onJobValueChange(val: any): void {
    if (!val) {
      this.addJobFormData.selectedJob = null;
      this.addJobFormData.jobId = null;
      this.addJobFormData.mandatory = false;
      this.addJobFormData.transitTime = 0;
      this.addJobFormData.transitTime1 = 0;
    }
  }

  onGeoTypeSelect(selected: any): void {
    this.addJobFormData.geoType = selected?.codeValue || selected?.name || null;
    this.addJobFormData.geoTypeId = selected?.id || null;
    this.addJobFormData.location = null;
    this.addJobFormData.locationLabel = null;
    this.updateLocationLazyConfig();
  }

  onGeoTypeValueChange(val: any): void {
    if (!val) {
      this.addJobFormData.geoType = null;
      this.addJobFormData.geoTypeId = null;
      this.addJobFormData.location = null;
      this.addJobFormData.locationLabel = null;
      this.updateLocationLazyConfig();
    }
  }

  onLocationSelect(selected: any): void {
    this.addJobFormData.location = selected?.name || (this.locationLazyOptionValue ? selected?.[this.locationLazyOptionValue] : null) || null;
    this.addJobFormData.locationLabel = selected?.name || (this.locationLazyOptionLabel ? selected?.[this.locationLazyOptionLabel] : null) || this.addJobFormData.location;
  }

  onLocationValueChange(val: any): void {
    if (!val) {
      this.addJobFormData.location = null;
      this.addJobFormData.locationLabel = null;
    }
  }

  updateLocationLazyConfig(): void {
    const geoType = this.addJobFormData.geoType;
    if (!geoType) {
      this.locationLazyEndpoint = '';
      this.locationLazyPayload = {};
      return;
    }
    const key = geoType.trim().toLowerCase();
    const map: Record<string, { endpoint: string; optionLabel: string; optionValue: string; payload: any }> = {
      state: {
        endpoint: 'state/search-state',
        optionLabel: 'name',
        optionValue: 'name',
        payload: { sortBy: 'name', sortOrder: 'asc' }
      },
      city: {
        endpoint: 'city/search-city',
        optionLabel: 'name',
        optionValue: 'name',
        payload: { sortBy: 'name', sortOrder: 'asc' }
      },
      district: {
        endpoint: 'district/search-district',
        optionLabel: 'name',
        optionValue: 'name',
        payload: { sortBy: 'name', sortOrder: 'asc' }
      },
      country: {
        endpoint: 'country/search-country',
        optionLabel: 'name',
        optionValue: 'name',
        payload: { sortBy: 'name', sortOrder: 'asc' }
      },
      shippoint: {
        endpoint: 'shipPoint/search-shipPoint',
        optionLabel: 'name',
        optionValue: 'name',
        payload: { sortBy: 'name', sortOrder: 'asc' }
      },
      'ship point': {
        endpoint: 'shipPoint/search-shipPoint',
        optionLabel: 'name',
        optionValue: 'name',
        payload: { sortBy: 'name', sortOrder: 'asc' }
      }
    };

    const cfg = map[key] || map['city'];
    this.locationLazyEndpoint = cfg.endpoint;
    this.locationLazyOptionLabel = cfg.optionLabel;
    this.locationLazyOptionValue = cfg.optionValue;
    this.locationLazyLabelField = cfg.optionLabel;
    this.locationLazyPayload = { ...cfg.payload };
  }

  openAddJobDialog(targetIndex?: number) {
    this.addJobFormData = this.getDefaultAddJobFormData();
    this.updateTargetLineOptions();
    if (targetIndex !== undefined && targetIndex !== null && targetIndex >= 0 && targetIndex < this.bookingJobsTable.length) {
      const targetRow = this.bookingJobsTable[targetIndex];
      const isTargetTransport = (targetRow?.jobType || '').toString().trim().toUpperCase() === 'TRANSPORT';
      this.addJobFormData.isLinehaul = isTargetTransport;
      this.addJobFormData.insertAfterIndex = targetIndex;
      this.updateTargetLineOptions();
    } else if (this.bookingJobsTable.length > 0) {
      this.addJobFormData.insertAfterIndex = this.bookingJobsTable.length - 1;
    } else {
      this.addJobFormData.insertAfterIndex = null;
    }

    const availableOptions = this.targetLineOptions;
    if (availableOptions.length > 0) {
      const exists = availableOptions.some(opt => opt.value === this.addJobFormData.insertAfterIndex);
      if (!exists) {
        this.addJobFormData.insertAfterIndex = availableOptions[availableOptions.length - 1].value;
      }
    } else {
      this.addJobFormData.insertAfterIndex = null;
    }

    this.jobLazyPayload = this.buildJobLazyPayload(!!this.addJobFormData.isLinehaul);
    this.updateLocationLazyConfig();
    this.syncLinehaulSplitModel();
    this.showAddJobDialog = true;
  }

  targetLineOptions: Array<{ label: string; value: number }> = [];

  updateTargetLineOptions(): void {
    const isLinehaul = !!this.addJobFormData?.isLinehaul;
    this.targetLineOptions = (this.bookingJobsTable || [])
      .map((row, idx) => ({ row, idx }))
      .filter(({ row }) => {
        const rowJobType = (row.jobType || '').toString().trim().toUpperCase();
        return isLinehaul ? rowJobType === 'TRANSPORT' : (rowJobType === 'NON_TRANSPORT' || rowJobType !== 'TRANSPORT');
      })
      .map(({ row, idx }) => {
        const seqDisplay = row.sequence !== undefined && row.sequence !== null ? row.sequence : (idx + 1);
        const label = `Line ${idx + 1} (Seq ${seqDisplay}): ${row.serviceName || ''} - ${row.jobName || ''}`;
        return { label, value: idx };
      });
  }

  closeAddJobDialog() {
    this.showAddJobDialog = false;
    this.jobOptions = [];
    this.locationOptions = [];
  }

  onIsLinehaulChange() {
    this.addJobFormData.jobId = null;
    this.addJobFormData.selectedJob = null;
    this.jobLazyPayload = this.buildJobLazyPayload(!!this.addJobFormData.isLinehaul);
    this.addJobFormData.geoType = null;
    this.addJobFormData.geoTypeId = null;
    this.addJobFormData.location = null;
    this.addJobFormData.locationLabel = null;
    this.updateLocationLazyConfig();

    this.updateTargetLineOptions();
    const availableOptions = this.targetLineOptions;
    if (availableOptions.length > 0) {
      const exists = availableOptions.some(opt => opt.value === this.addJobFormData.insertAfterIndex);
      if (!exists) {
        this.addJobFormData.insertAfterIndex = availableOptions[availableOptions.length - 1].value;
      }
    } else {
      this.addJobFormData.insertAfterIndex = null;
    }

    this.syncLinehaulSplitModel();
  }

  onSequenceChange() {
    this.syncLinehaulSplitModel();
  }

  onJobChange() {
    const selected = this.jobOptions.find(o => o.value === this.addJobFormData.jobId)?.data;
    this.addJobFormData.selectedJob = selected || null;
    this.addJobFormData.mandatory = !!(selected?.jobName?.mandatory ?? selected?.mandatory ?? false);
    const duration = Number(selected?.timeDuration ?? selected?.jobName?.timeDuration ?? 0) || 0;
    this.addJobFormData.transitTime = duration;
    this.addJobFormData.transitTime1 = duration;
  }

  onGeoTypeChange() {
    const selected = this.geoTypeOptions.find(o => o.value === this.addJobFormData.geoType || o.id === this.addJobFormData.geoType);
    this.addJobFormData.geoTypeId = selected?.id || null;
    this.addJobFormData.location = null;
    this.addJobFormData.locationLabel = null;
    this.locationOptions = [];
    this.onLocationTypeahead('');
  }

  onJobDropdownTypeahead(event: any): void {
    this.loadJobOptions(event?.filter ?? '');
  }

  onLocationDropdownTypeahead(event: any): void {
    this.onLocationTypeahead(event?.filter ?? '');
  }

  addJob() {
    if (!this.addJobFormData?.jobId || !this.addJobFormData?.selectedJob) return;

    let targetIndex = this.bookingJobsTable.length - 1;
    if (this.bookingJobsTable.length > 0) {
      if (this.addJobFormData.insertAfterIndex !== null && this.addJobFormData.insertAfterIndex !== undefined) {
        targetIndex = Math.min(Math.max(Number(this.addJobFormData.insertAfterIndex), 0), this.bookingJobsTable.length - 1);
      }
    } else {
      targetIndex = -1;
    }

    const targetRow = targetIndex >= 0 ? this.bookingJobsTable[targetIndex] : null;
    const nextRow = (targetIndex >= 0 && targetIndex < this.bookingJobsTable.length - 1)
      ? this.bookingJobsTable[targetIndex + 1]
      : null;

    const createdRows = this.buildRowsFromSelectedJob(targetIndex);
    if (!createdRows.length) return;

    const insertPos = targetIndex < 0 ? 0 : targetIndex + 1;
    this.bookingJobsTable.splice(insertPos, 0, ...createdRows);
    this.resequenceAndNormalize();

    createdRows.forEach(row => {
      row.status = row.status || (row.sequence === 1 ? 'Due' : 'Not_Due');
    });

    if (this.isConfirmed && this.targetBookingId) {
      const payloadObject = createdRows[0];
      this.bookingService.addBookingJobs(this.targetBookingId, payloadObject).subscribe({
        next: () => {
          this.closeAddJobDialog();
          this.refreshJobDetails.emit();
        },
        error: (err: any) => {
          console.error('Error adding booking job via API:', err);
          this.bookingJobsTable.splice(insertPos, createdRows.length);
          this.resequenceAndNormalize();
        }
      });
      return;
    }

    if (this.addJobFormData.isLinehaul && nextRow) {
      const isNextTransport = (nextRow.jobType || '').toString().trim().toUpperCase() === 'TRANSPORT';
      const isTargetTransport = targetRow ? (targetRow.jobType || '').toString().trim().toUpperCase() === 'TRANSPORT' : false;

      if (isNextTransport && isTargetTransport) {
        const insertedJob = createdRows[0];
        if (insertedJob && insertedJob.to) {
          nextRow.from = insertedJob.to;
        }
        if (Number(this.addJobFormData.km2) > 0) {
          nextRow.distance = Number(this.addJobFormData.km2);
        }
        if (Number(this.addJobFormData.transitTime2) > 0) {
          nextRow.transitTime = Number(this.addJobFormData.transitTime2);
        }
      }
    }

    this.captureInitialStatuses();
    this.loadGeoTypeOptions();
    this.updateBookingJobs();
    this.closeAddJobDialog();
  }

  deleteJobRow(index: number) {
    if (index < 0 || index >= this.bookingJobsTable.length) return;

    const deleting = this.bookingJobsTable[index];
    if (!this.canShuffleJob(deleting)) return;

    this.confirmationService.confirm({
      message: this.t('dialogs.confirmDeleteRecords', 'Are you sure you want to delete {count} record(s)?', { count: 1 }),
      header: this.t('dialogs.deleteConfirmation', 'Delete Confirmation'),
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.performDeleteJobRow(index);
      }
    });
  }

  private isPersistentJobId(id: any): boolean {
    if (!id) return false;
    if (typeof id === 'string' && id.trim().length > 0) {
      const num = Number(id);
      if (isNaN(num) || num > 1000) return true;
    }
    return false;
  }

  private performDeleteJobRow(index: number) {
    if (index < 0 || index >= this.bookingJobsTable.length) return;

    const deleting = this.bookingJobsTable[index];
    const jobId = deleting?.id ?? deleting?._id ?? null;

    if (this.isConfirmed && this.targetBookingId && jobId) {
      this.bookingService.deleteBookingJobs(String(jobId)).subscribe({
        next: () => {
          this.refreshJobDetails.emit();
        },
        error: (err: any) => {
          console.error('Error deleting booking job via API:', err);
        }
      });
      return;
    }

    const isLinehaul = (deleting?.legBehavior || '').toString().toLowerCase() === 'linehaul';
    if (isLinehaul) {
      const prev = index > 0 ? this.bookingJobsTable[index - 1] : null;
      const next = index < this.bookingJobsTable.length - 1 ? this.bookingJobsTable[index + 1] : null;
      if (prev && next) {
        prev.to = deleting?.to || prev.to;
        next.from = deleting?.to || next.from;
      } else if (!prev && next) {
        next.from = deleting?.from || next.from;
      } else if (prev && !next) {
        prev.to = deleting?.to || prev.to;
      }
    }

    const isDue = (deleting?.status || '').toString().trim() === 'Due';
    const deletedGcId = this.getNormalizedGcId(deleting);

    if (isDue) {
      for (let i = index + 1; i < this.bookingJobsTable.length; i++) {
        const nextJob = this.bookingJobsTable[i];
        if (this.getNormalizedGcId(nextJob) === deletedGcId) {
          nextJob.status = 'Due';
          break;
        }
      }
    }

    this.bookingJobsTable.splice(index, 1);
    this.resequenceAndNormalize();
    this.initialStatusesByIndex = this.bookingJobsTable.map(j => j.status);
    this.updateBookingJobs();
  }

  get hasAnyRowTasks(): boolean {
    return (
      Array.isArray(this.bookingJobsTable) &&
      this.bookingJobsTable.some(row => Array.isArray(row?.bookingTask) && row.bookingTask.length > 0)
    );
  }

  get dynamicActionsColWidth(): string {
    if (this.isReadOnly) {
      return this.hasAnyRowTasks ? '5.5rem' : '0rem';
    }
    return this.hasAnyRowTasks ? '12rem' : '5.5rem';
  }

  toggleRowTasks(index: number) {
    this.expandedTask = this.expandedTask === index ? null : index;
  }

  toggleRowLegs(index: number) {
    this.expandedLeg = this.expandedLeg === index ? null : index;
  }

  toggleServiceExpansion(service: any): void {
    service.isExpanded = !service.isExpanded;
  }

  goToBasicInfo(): void {
    this.navigateToStep.emit(1);
  }

  getTotalServices(): number {
    const uniqueNames = new Set(
    this.bookingJobsTable
      .filter(row => row.serviceName != null)
      .map(row => row.serviceName)
    );
    return uniqueNames.size;
  }

  getTotalJobs(): number {
    return this.bookingJobsTable.length;
  }

  // Returns total number of tasks (TaskMaster)
  getTotalTasks(): number {
    let count = 0;
    for (const job of this.bookingJobsTable) {
      if (job.bookingTask && Array.isArray(job.bookingTask)) {
        count += job.bookingTask.length;
      }
    }
    return count;
  }

  onJobTableDragStart(event: DragEvent, index: number): void {
    if (!this.canShuffleJob(this.bookingJobsTable[index])) {
      event.preventDefault();
      return;
    }
    this.jobTableDragIndex = index;
    this.jobTableDragging = index;
  }

  onJobTableDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();

    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
  }

  swapTwoJobs(arr: any[], fromIndex: number, toIndex: number): void {
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= arr.length || toIndex >= arr.length) {
      return;
    }

    // Swap sequence numbers between the two items only
    const tempSeq = arr[fromIndex].sequence;
    arr[fromIndex].sequence = arr[toIndex].sequence;
    arr[toIndex].sequence = tempSeq;

    // Swap array positions of the two items only
    const tempItem = arr[fromIndex];
    arr[fromIndex] = arr[toIndex];
    arr[toIndex] = tempItem;
  }

  onJobTableDrop(event: DragEvent, targetIndex: number): void {
    event.preventDefault();
    event.stopPropagation();
    if (
      this.jobTableDragIndex !== null &&
      this.jobTableDragIndex !== targetIndex &&
      this.canShuffleBetween(
        this.bookingJobsTable[this.jobTableDragIndex],
        this.bookingJobsTable[targetIndex]
      )
    ) {
      this.swapTwoJobs(this.bookingJobsTable, this.jobTableDragIndex, targetIndex);
      this.bookingJobsTable = [...this.bookingJobsTable];
      this.updateBookingJobs();

      if (this.isConfirmed && this.targetBookingId) {
        this.bookingService.updateBookingJobs(this.targetBookingId, this.bookingJobsTable).subscribe({
          next: () => {
            this.refreshJobDetails.emit();
          },
          error: (err: any) => {
            console.error('Error updating booking jobs sequence via API:', err);
          }
        });
      }
    }
    this.jobTableDragIndex = null;
    this.jobTableDragging = null;
    this.dragOverRow = null;
  }

  onJobTableDragEnter(event: DragEvent, index: number): void {
    event.preventDefault();
    this.dragOverRow = index;
  }

  onJobTableDragLeave(event: DragEvent, index: number): void {
    this.dragOverRow = index;
  }

  onJobTableDragEnd(event: DragEvent): void {
    this.jobTableDragIndex = null;
    this.jobTableDragging = null;
    this.dragOverRow = null;
  }

  trackById(index: number, item: any) {
    return item.id;
  }

  private getDefaultAddJobFormData() {
    return {
      isLinehaul: false,
      jobId: null,
      selectedJob: null,
      mandatory: false,
      transitTime: 0,
      sequence: 1,
      insertAfterIndex: null as number | null,
      geoType: null,
      geoTypeId: null,
      location: null,
      locationLabel: null,
      km1: null,
      transitTime1: null,
      splitSecondLeg: false,
      km2: null,
      transitTime2: null,
    };
  }

  private getLastSequence(): number {
    if (!this.bookingJobsTable.length) return 0;
    return Math.max(...this.bookingJobsTable.map(j => Number(j.sequence) || 0));
  }

  private getNextId(): number {
    if (!this.bookingJobsTable.length) return 0;
    return Math.max(...this.bookingJobsTable.map(j => Number(j.id) || 0)) + 1;
  }

  private loadJobOptions(searchTerm = '') {
    this.isJobOptionsLoading = true;
    const payload = this.buildSearchJobPayload(!!this.addJobFormData.isLinehaul);
    const endpoint = environment.baseUrls.api + JOB_ENDPOINTS.GET_ALL;
    this.commonFunctionService.typeaheadDropdown(
      endpoint,
      searchTerm,
      'jobName.nameCode',
      payload
    ).subscribe({
      next: (res: any) => {
        const rows = res?.data?.data || res?.data || [];
        this.jobOptions = (Array.isArray(rows) ? rows : []).map((item: any) => ({
          label: item?.jobName?.nameCode || item?.jobName?.name || item?.jobNameId || item?.id || '',
          value: item?.id,
          data: item,
        })).filter(o => !!o.value);
        this.isJobOptionsLoading = false;
      },
      error: () => {
        this.jobOptions = [];
        this.isJobOptionsLoading = false;
      }
    });
  }

  private buildSearchJobPayload(isLinehaul: boolean) {
    return {
      page: 1,
      limit: 100,
      sortBy: 'jobName.nameCode',
      sortOrder: 'asc',
      include: { jobName: true, service: true, subService: true, TaskMaster: true },
      filters: {
        jobName: isLinehaul
          ? { linehaul: true }
          : { delivery: false, pickupAndDelivery: false, pickup: false }
      }
    };
  }

  private buildRowsFromSelectedJob(targetIndex: number): any[] {
    const selectedJob = this.addJobFormData.selectedJob;
    const targetRow = (this.bookingJobsTable.length > 0 && targetIndex >= 0 && targetIndex < this.bookingJobsTable.length)
      ? this.bookingJobsTable[targetIndex]
      : null;

    const baseRow: any = {
      serviceId: targetRow?.serviceId || selectedJob?.serviceId || selectedJob?.service?.id || null,
      serviceName: targetRow?.serviceName || selectedJob?.service?.nameCode || selectedJob?.serviceName || '',
      subServiceId: targetRow?.subServiceId || selectedJob?.subServiceId || selectedJob?.subService?.id || null,
      subServiceName: targetRow?.subServiceName || selectedJob?.subService?.name || selectedJob?.subServiceName || '',
      gcId: targetRow?.gcId ?? targetRow?.gc_id ?? targetRow?.gc?.id ?? null,
      jobType: selectedJob?.jobType || targetRow?.jobType || '',
      jobLocation: selectedJob?.jobLocation || targetRow?.jobLocation || '',
      descriptions: selectedJob?.descriptions || targetRow?.descriptions || '',
      bookingBranch: targetRow?.bookingBranch || null,
      servingBranch: targetRow?.servingBranch || null,
      deliveryBranch: targetRow?.deliveryBranch || null,
      customer: targetRow?.customer || null,
      consignor: targetRow?.consignor || null,
      consignee: targetRow?.consignee || null,
      billingParty: targetRow?.billingParty || null,

      jobNameId: selectedJob?.jobName?.id || selectedJob?.id || this.addJobFormData.jobId || null,
      jobName: selectedJob?.jobName?.nameCode || selectedJob?.jobName || selectedJob?.nameCode || '',
      legBehavior: selectedJob?.legBehavior || (this.addJobFormData.isLinehaul ? 'Linehaul' : ''),
      mandatory: !!this.addJobFormData.mandatory,
      transitTime: Number(this.addJobFormData.transitTime) || 0,
      bookingTask: Array.isArray(selectedJob?.TaskMaster) ? selectedJob.TaskMaster : [],
      tasksCount: Array.isArray(selectedJob?.TaskMaster) ? selectedJob.TaskMaster.length : 0,
    };

    if (!this.addJobFormData.isLinehaul) {
      return [{
        ...baseRow,
        from: targetRow?.from || '',
        to: targetRow?.to || '',
        mode: targetRow?.mode || '',
        distance: Number(targetRow?.distance) || 0,
        transitTime: Number(this.addJobFormData.transitTime) || 0,
      }];
    }

    const locationLabel = this.addJobFormData.locationLabel || this.addJobFormData.location;
    if (!this.addJobFormData.geoType || !locationLabel) return [];

    const fromValue = targetRow?.to || '';
    const newPoint = locationLabel;

    const leg1Km = Number(this.addJobFormData.km1);
    const leg1Tt = Number(this.addJobFormData.transitTime1 ?? this.addJobFormData.transitTime);
    if (!isFinite(leg1Km) || leg1Km <= 0) return [];
    if (!isFinite(leg1Tt) || leg1Tt < 0) return [];

    const insertedRow = {
      ...baseRow,
      from: fromValue,
      to: newPoint,
      distance: leg1Km,
      transitTime: leg1Tt,
      geoType: this.addJobFormData.geoType,
      geoTypeId: this.addJobFormData.geoTypeId || null,
      location: newPoint,
      nextDistance: Number(this.addJobFormData.km2) || 0,
      nextTransitTime: Number(this.addJobFormData.transitTime2) || 0,
    };

    return [insertedRow];
  }

  private inferServiceName(desiredSequence: number): string {
    return this.getContextRow(desiredSequence)?.serviceName || this.bookingJobsTable.at(-1)?.serviceName || '';
  }

  private inferSubServiceName(desiredSequence: number): string {
    return this.getContextRow(desiredSequence)?.subServiceName || this.bookingJobsTable.at(-1)?.subServiceName || '';
  }

  private inferJobType(desiredSequence: number): string {
    return this.getContextRow(desiredSequence)?.jobType || this.bookingJobsTable.at(-1)?.jobType || '';
  }

  private getContextRow(desiredSequence: number): any | null {
    if (!this.bookingJobsTable.length) return null;
    const idx = Math.min(Math.max(desiredSequence - 1, 0), this.bookingJobsTable.length - 1);
    return this.bookingJobsTable[idx] || null;
  }

  private syncLinehaulSplitModel() {
    if (!this.addJobFormData.isLinehaul) {
      this.addJobFormData.splitSecondLeg = false;
      return;
    }
    let targetRow: any = null;
    if (this.addJobFormData.insertAfterIndex !== null && this.addJobFormData.insertAfterIndex !== undefined) {
      const idx = Number(this.addJobFormData.insertAfterIndex);
      if (idx >= 0 && idx < this.bookingJobsTable.length) {
        targetRow = this.bookingJobsTable[idx];
      }
    } else if (this.bookingJobsTable.length > 0) {
      targetRow = this.bookingJobsTable[this.bookingJobsTable.length - 1];
    }

    const splitExisting = targetRow !== null || this.bookingJobsTable.length > 0;
    this.addJobFormData.splitSecondLeg = splitExisting;
  }

  onGeoTypeFilter(event: any) {
    const searchTerm = event?.target?.value ?? '';
    if (searchTerm && searchTerm.length < 2) return;
  }

  loadGeoTypeOptions(): void {
    if (this.isGeoTypeOptionsLoading) {
      return;
    }
    this.isGeoTypeOptionsLoading = true;
    const payload = {
      filters: { codeType: 'Geo' },
      sortBy: 'codeValue',
      sortOrder: 'asc'
    };
    this.bookingService.getGeoTypes(payload).subscribe({
      next: (res: any) => {
        const rows = res?.data?.data || res?.data || [];
        if (Array.isArray(rows) && rows.length > 0) {
          this.geoTypeOptions = rows.map((item: any) => ({
            label: item?.codeValue || item?.name || item?.id || '',
            value: item?.codeValue || item?.name || item?.id || '',
            id: item?.id,
            data: item
          }));
        }
        this.isGeoTypeOptionsLoading = false;
      },
      error: (err: any) => {
        console.error('Error loading geo type options:', err);
        this.isGeoTypeOptionsLoading = false;
      }
    });
  }

  locationOptions: Array<{ label: string; value: string }> = [];

  onLocationTypeahead(search: string) {
    const geoType = this.addJobFormData.geoType;
    if (!geoType) return;
    const config = this.getGeoTypeConfig(geoType);
    if (!config) return;
    this.commonFunctionService.typeaheadDropdown(
      environment.baseUrls.api + config.endpoint,
      search,
      config.optionValue,
      config.payload
    ).subscribe((res: any) => {
      const arr = res?.data?.data || [];
      this.locationOptions = arr.map((item: any) => ({
        label: config.optionLabel(item),
        value: item[config.optionValue]
      }));
    });
  }

  onLocationChange() {
    const opt = this.locationOptions.find(o => o.value === this.addJobFormData.location);
    this.addJobFormData.locationLabel = opt?.label || this.addJobFormData.location;
  }

  private getGeoTypeConfig(geoType: string): { endpoint: string; optionLabel: (item: any) => string; optionValue: string; payload: any } | null {
    if (!geoType) return null;
    const matchedOption = this.geoTypeOptions.find(o => o.value === geoType || o.id === geoType);
    const key = (matchedOption?.label || geoType).trim().toLowerCase();

    const geoTypeEndpoints: Record<string, any> = {
      state: {
        endpoint: 'state/search-state',
        optionLabel: (item: any) => `${item.code} - ${item.name}`,
        optionValue: 'name',
        payload: { limit: 200, sortBy: 'nameCode', sortOrder: 'asc' }
      },
      city: {
        endpoint: 'city/search-city',
        optionLabel: (item: any) => item.name,
        optionValue: 'name',
        payload: { limit: 500, sortBy: 'name', sortOrder: 'asc' }
      },
      district: {
        endpoint: 'district/search-district',
        optionLabel: (item: any) => item.name,
        optionValue: 'name',
        payload: { limit: 300, sortBy: 'name', sortOrder: 'asc' }
      },
      country: {
        endpoint: 'country/search-country',
        optionLabel: (item: any) => `${item.code} - ${item.name}`,
        optionValue: 'name',
        payload: { limit: 250, sortBy: 'nameCode', sortOrder: 'asc' }
      },
      shippoint: {
        endpoint: 'shipPoint/search-shipPoint',
        optionLabel: (item: any) => item.name,
        optionValue: 'name',
        payload: { limit: 200 }
      },
      'ship point': {
        endpoint: 'shipPoint/search-shipPoint',
        optionLabel: (item: any) => item.name,
        optionValue: 'name',
        payload: { limit: 200 }
      }
    };
    return geoTypeEndpoints[key] || (geoTypeEndpoints as any)[geoType] || null;
  }

  private resequenceAndNormalize() {
    const gcGroupSequences = new Map<string | null, number>();
    this.bookingJobsTable.forEach((row, idx) => {
      row.id = idx;
      const gcKey = this.getNormalizedGcId(row);
      const currentSeq = (gcGroupSequences.get(gcKey) || 0) + 1;
      gcGroupSequences.set(gcKey, currentSeq);
      row.sequence = currentSeq;
    });
  }
}




