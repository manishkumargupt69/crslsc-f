import { TranslationService } from '@/core/i18n/translation.service';
import { Component, OnInit, inject, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { DatePickerModule } from 'primeng/datepicker';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { UtilityService } from '@/layout/service/utility.service';
import { CITY_ENDPOINTS, TRANSPORT_ROUTE_ENDPOINTS, TRIPSHEET_ENDPOINTS } from '@/apiEndPoint';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { TripService } from '../../trip/trip.service';
import { EmptyTripService } from './empty.service';
import { TransportService } from '@/pages/masterData/operation/transport-route/transport.service';

@Component({
  selector: 'app-empty-trip-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, DatePickerModule, ButtonModule, InputTextModule, LazyDropdownComponent],
  templateUrl: './empty-trip-form.component.html',
  styleUrl: './empty-trip-form.component.scss'
})
export class EmptyTripFormComponent implements OnInit {
  locationEndpoint = CITY_ENDPOINTS.GET_ALL;
  routeEndpoint = TRANSPORT_ROUTE_ENDPOINTS.GET_ALL;
  vehicleEndpoint = TRIPSHEET_ENDPOINTS.GET_ALL;

  emptyTripForm!: FormGroup;
  isSubmitting = false;
  isEditMode = false;
  editId: string = '';
  routeOptions: any[] = [];
  sourceSelectedOptionData: any = null;
  destinationSelectedOptionData: any = null;
  routeSelectedOptionData: any = null;
  vehicleSelectedOptionData: any = null;
  selectedFrom = '';
  selectedTo = '';
  driverName = '';
  routeKm: number | null = null;
  isViewOnly = false;
  private rowData: any = null;
  private selectedVehicleItem: any = null;

  @Input() selectedTrip: any = null;
  @Input() viewOnly = false;
  @Output() formSubmitted = new EventEmitter<any>();
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  get locationPayload(): any {
    return {
      page: 1,
      limit: 25,
      sortBy: 'name',
      sortOrder: 'asc'
    };
  }

  get routePayload(): any {
    const filters: any = {};
    if (this.selectedFrom) filters.fromGeoName = { equals: this.selectedFrom };
    if (this.selectedTo) filters.toGeoName = { equals: this.selectedTo };
    return {
      page: 1,
      limit: 25,
      sortBy: 'name',
      sortOrder: 'asc',
      ...(Object.keys(filters).length ? { filters } : {})
    };
  }

  get vehiclePayload(): any {
    return {
      page: 1,
      limit: 25,
      sortBy: 'vehicle.vehicleNumber',
      sortOrder: 'asc',
      filters: { vehicle: { ownershipType: 'Own' }, status: { codeValue: 'Created' } },
      include: {
        vehicle: { select: { vehicleNumber: true, vehicleTypeId: true } },
        driver: { select: { nameCode: true, id: true } },
        status: { select: { codeValue: true } }
      }
    };
  }

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private utilityService: UtilityService,
    private transportService: TransportService,
    private tripService: TripService,
    private emptyService: EmptyTripService
  ) {
    const nav = this.router.getCurrentNavigation();
    const state = nav?.extras?.state;
    this.rowData = state?.['row'] || null;
    this.isViewOnly = state?.['viewOnly'] || false;
  }

  ngOnInit(): void {
    this.emptyTripForm = this.fb.group({
      source: [null, Validators.required],
      destination: [null, Validators.required],
      routeId: [null, Validators.required],
      startDate: [null],
      endDate: [null],
      vehicleId: [null, Validators.required]
    });

    this.rowData = this.selectedTrip || this.rowData;
    this.isViewOnly = this.viewOnly || this.isViewOnly;

    if (!this.rowData) {
      this.isEditMode = false;
      this.editId = '';
      this.resetSelectedOptionData();
    } else {
      this.isEditMode = true;
      this.editId = this.rowData.id;
      this.prepareSelectedOptionDataFromRow(this.rowData);
      this.tripService.detailTrip(this.rowData.id, {
        include: {
          vehicle: { select: { vehicleNumber: true, id: true } },
          driver: { select: { nameCode: true, id: true } },
          status: { select: { codeValue: true } },
          route: { select: { name: true, id: true, routeKm: true } }
        }
      }).subscribe({
        next: (res: any) => {
          const data = res?.data?.data;
          this.selectedFrom = data?.source || '';
          this.selectedTo = data?.destination || '';
          this.driverName = data?.driver?.nameCode || '';
          this.routeKm = data?.routeKm || null;
          this.prepareSelectedOptionDataFromRow(data);
          this.selectedVehicleItem = {
            id: data?.tripSheetId,
            vehicleId: data?.vehicleId,
            vehicle: { vehicleNumber: data?.vehicle?.vehicleNumber, vehicleTypeId: data?.vehicle?.vehicleTypeId },
            driver: data?.driver ? { id: data.driver.id, nameCode: data.driver.nameCode } : null
          };
          this.routeOptions = [{
            label: data?.routeName,
            value: data?.routeId,
            data: { routeKm: data?.routeKm, name: data?.routeName }
          }];

          this.emptyTripForm.patchValue({
            source: data?.source,
            destination: data?.destination,
            routeId: data?.routeId,
            startDate: data?.startDate ? new Date(data.startDate) : null,
            endDate: data?.endDate ? new Date(data.endDate) : null,
            vehicleId: data?.vehicleId
          });

          if (this.isViewOnly) {
            this.emptyTripForm.disable();
          }
        }
      });
    }
  }

  // Source
  onSourceChange(event: any): void {
    this.selectedFrom = event || '';
    this.sourceSelectedOptionData = this.selectedFrom ? { name: this.selectedFrom } : null;
    this.emptyTripForm.patchValue({ routeId: null });
    this.routeOptions = [];
    this.routeSelectedOptionData = null;
    this.routeKm = null;
    if (this.selectedFrom) this.loadRouteOptions();
  }

  // Destination
  onDestinationChange(event: any): void {
    this.selectedTo = event || '';
    this.destinationSelectedOptionData = this.selectedTo ? { name: this.selectedTo } : null;
    this.emptyTripForm.patchValue({ routeId: null });
    this.routeOptions = [];
    this.routeSelectedOptionData = null;
    this.routeKm = null;
    if (this.selectedTo) this.loadRouteOptions();
  }

  // Route
  onRouteFilter(event: any): void {
    this.loadRouteOptions(event?.filter ?? '');
  }

  loadRouteOptions(searchTerm: string = ''): void {
    const payload: any = {
      sortBy: 'name', sortOrder: 'asc',
      filters: {}
    };
    if (searchTerm && searchTerm.length < 2) return;
    if (searchTerm) payload.filters = { ...payload.filters, name: { contains: searchTerm } };
    if (this.selectedFrom) payload.filters = { ...payload.filters, fromGeoName: { equals: this.selectedFrom } };
    if (this.selectedTo) payload.filters = { ...payload.filters, toGeoName: { equals: this.selectedTo } };

    this.transportService.getNetworkLeg(payload).subscribe((res: any) => {
      this.routeOptions = (res?.data?.data || []).map((item: any) => ({
        label: item.name,
        value: item.id,
        data: item
      }));
    });
  }

  onRouteChange(event: any): void {
    const selected = this.routeOptions.find(r => r.value === event);
    this.routeSelectedOptionData = event
      ? { id: event, name: selected?.data?.name || selected?.label || '' }
      : null;
    this.routeKm = selected?.data?.routeKm || null;
  }

  // Vehicle
  onVehicleChange(event: any): void {
    this.emptyTripForm.patchValue({ vehicleId: event });
    if (!event) {
      this.selectedVehicleItem = null;
      this.vehicleSelectedOptionData = null;
      this.driverName = '';
    }
  }

  onVehicleItemSelect(option: any): void {
    this.selectedVehicleItem = option || null;
    this.vehicleSelectedOptionData = option
      ? { vehicleId: option.vehicleId, vehicle: { vehicleNumber: option.vehicle?.vehicleNumber || '' } }
      : null;
    this.driverName = option?.driver?.nameCode || '';
  }

  private resetSelectedOptionData(): void {
    this.sourceSelectedOptionData = null;
    this.destinationSelectedOptionData = null;
    this.routeSelectedOptionData = null;
    this.vehicleSelectedOptionData = null;
  }

  private prepareSelectedOptionDataFromRow(row: any): void {
    this.sourceSelectedOptionData = row?.source ? { name: row.source } : null;
    this.destinationSelectedOptionData = row?.destination ? { name: row.destination } : null;
    this.routeSelectedOptionData = row?.routeId
      ? { id: row.routeId, name: row.routeName || row?.route?.name || '' }
      : null;
    this.vehicleSelectedOptionData = row?.vehicleId
      ? { vehicleId: row.vehicleId, vehicle: { vehicleNumber: row?.vehicle?.vehicleNumber || '' } }
      : null;
  }

  buildPayload(): any {
    const { source, destination, routeId, startDate, endDate, vehicleId } = this.emptyTripForm.value;
    const selectedRoute = this.routeOptions.find(r => r.value === routeId);

    const payload: any = {
      transportMode: 'Road',
      vehicleTypeId: this.selectedVehicleItem?.vehicle?.vehicleTypeId,
      vehicleId: this.selectedVehicleItem?.vehicleId ?? vehicleId,
      driverId: this.selectedVehicleItem?.driver?.id,
      ownershipType: 'Own',
      loadStatus: 'EMPTY',
      tripSheetId: this.selectedVehicleItem?.id,
      routeId,
      routeName: selectedRoute?.data?.name,
      routeKm: selectedRoute?.data?.routeKm,
      source,
      destination
    };

    if (startDate) payload.startDate = startDate;
    if (endDate) payload.endDate = endDate;
    return payload;
  }

  onSubmit(): void {
    if (this.isViewOnly) {
      return;
    }

    if (this.emptyTripForm.invalid) {
      this.emptyTripForm.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;
    const payload = this.buildPayload();

    if (this.isEditMode) {
      this.emptyService.updateEmptyTrip(this.editId, payload).subscribe({
        next: (res: any) => {
          this.isSubmitting = false;
          this.utilityService.showSuccess(
            res?.message || this.t('successMessages.emptyTripUpdated', 'Empty trip updated successfully')
          );
          this.formSubmitted.emit();
        },
        error: (err: any) => {
          this.isSubmitting = false;
          this.utilityService.showError(
            err?.error?.message || this.t('errorMessages.updateFailed', 'Update failed')
          );
        }
      });
    } else {
      this.emptyService.addEmptyTrip(payload).subscribe({
        next: (res: any) => {
          this.isSubmitting = false;
          this.utilityService.showSuccess(
            res?.message || this.t('successMessages.emptyTripCreated', 'Empty trip created successfully')
          );
          this.formSubmitted.emit();
        },
        error: (err: any) => {
          this.isSubmitting = false;
          this.utilityService.showError(
            err?.error?.message || this.t('errorMessages.emptyTripCreateFailed', 'Failed to create empty trip')
          );
        }
      });
    }
  }
}



