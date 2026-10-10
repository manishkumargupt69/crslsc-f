import { Component, OnInit, ChangeDetectorRef, Input, Output, EventEmitter, inject } from '@angular/core';
import { Router } from '@angular/router';
import { TranslationService } from '@/core/i18n/translation.service';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { CalendarModule } from 'primeng/calendar';
import { CardModule } from 'primeng/card';
import { FormsModule } from '@angular/forms';
import { TooltipModule } from 'primeng/tooltip';
import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';
import { Button } from "primeng/button";
import { UtilityService } from 'src/app/layout/service/utility.service';
import { ButtonModule } from 'primeng/button';
import { LazyDropdownComponent } from '@/shared/lazy-dropdown/lazy-dropdown.component';
import { TransportRouteService, TransportRoutePayload } from './transport-route-form-service';
import { CITY_ENDPOINTS, COUNTRY_ENDPOINTS, SHIP_POINT_ENDPOINTS, STATE_ENDPOINTS } from '@/apiEndPoint';

interface GeoTypeSearchConfig {
  endpoint: string;
  field: string;
}

@Component({
  selector: 'app-transport-route-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, LazyDropdownComponent, ButtonModule, InputTextModule, InputNumberModule, CalendarModule, CardModule, FormsModule, TableModule, TooltipModule, Button],
  templateUrl: './transport-route-form.component.html',
  styleUrl: './transport-route-form.component.scss'
})

export class TransportRouteFormComponent implements OnInit {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  @Input() model: any = null;
  @Input() mode: 'add' | 'edit' | 'view' = 'add';
  @Output() close = new EventEmitter<void>();
  returnUrl: string = '';

  userHrsModel: number = 0;
  private isInitialEditPatchDone = false;

  fromShipPointLatLng: { lat: number; lng: number } = { lat: 0, lng: 0 };
  toShipPointLatLng: { lat: number; lng: number } = { lat: 0, lng: 0 };

  onUserHoursChange(event: any) {
    let inputHours = event?.value ?? 0;
    if (isNaN(inputHours) || inputHours == null) inputHours = 0;
    let currentDays = this.form.get('user_days')?.value ?? 0;
    let newDays = currentDays;
    let newHours = inputHours;
    if (inputHours >= 24) {
      newDays = currentDays + Math.floor(inputHours / 24);
      newHours = inputHours % 24;
    }
    const currentHours = this.form.get('user_hrs')?.value;
    if (currentDays !== newDays || currentHours !== newHours) {
      this.form.get('user_days')?.setValue(newDays, { emitEvent: false });
      this.form.get('user_hrs')?.setValue(newHours, { emitEvent: false });
      this.userHrsModel = newHours;
      this.cdr.detectChanges();
      setTimeout(() => {
        const inputEl = document.querySelector('input[formcontrolname="user_hrs"]') as HTMLInputElement;
        if (inputEl) inputEl.blur();
      }, 0);
    }
  }

  onReset() {
    if (this.form) this.form.reset();
    if (this.cardForm) this.cardForm.reset();
    if (this.cardEntries) this.cardEntries = [];
    this.selectedGeoTypeLabel = null;
    this.selectedTransportModeLabel = null;
    if (this.cdr) this.cdr.markForCheck();
    this.setCardFormFromField();
  }

  get minUserTime(): number {
    const googleDays = this.form?.get('t_days')?.value ?? 0;
    const googleHours = this.form?.get('t_hrs')?.value ?? 0;
    const googleTotalHours = (googleDays * 24) + googleHours;
    return Math.floor(googleTotalHours * 0.9);
  }

  get maxUserTime(): number {
    const googleDays = this.form?.get('t_days')?.value ?? 0;
    const googleHours = this.form?.get('t_hrs')?.value ?? 0;
    const googleTotalHours = (googleDays * 24) + googleHours;
    return Math.ceil(googleTotalHours * 1.1);
  }

  isMobile: boolean = false;

  openAddRouteDialog() {
    // TODO: Implement dialog logic for adding a route
  }

  ngDoCheck() {
    if (this.form) {
      const routeName = this.routeNameDisplay;
      if (this.form.get('name')?.value !== routeName) {
        this.form.get('name')?.setValue(routeName);
      }
    }
  }

  get submitLabel(): string {
    return this.mode === 'edit' ? this.t('buttons.update', 'Update') : this.t('buttons.save', 'Save');
  }

  isFormValidForSubmission(): boolean {
    return !!this.form && this.form.valid;
  }

  from: string = '';
  to: string = '';
  distance: number | null = null;
  cardForm!: FormGroup;
  cardEntries: Array<{ from: string; to: string; distance: number | null }> = [];

  get isViewMode(): boolean {
    return this.mode === 'view';
  }

  addCardEntry() {
    const isFirstEntry = this.cardEntries.length === 0;
    if (!isFirstEntry && this.cardForm.value.from === this.form.get('fromGeoName')?.value) {
      this.cardForm.get('from')?.setErrors({ reservedFrom: true });
    }
    if (this.cardForm.value.to === this.form.get('toGeoName')?.value) {
      this.cardForm.get('to')?.setErrors({ reservedTo: true });
    }
    if (this.cardForm.value.to === this.form.get('fromGeoName')?.value || this.cardForm.value.to === this.form.get('toGeoName')?.value) {
      this.cardForm.get('to')?.setErrors({ reservedTo: true });
    }
    const duplicateTo = this.cardEntries.some(e => e.to === this.cardForm.value.to);
    if (duplicateTo && this.cardForm.value.to !== this.form.get('toGeoName')?.value) {
      this.cardForm.get('to')?.setErrors({ duplicate: true });
    }
    if (this.cardForm.valid) {
      const newEntry = {
        from: this.cardForm.value.from,
        to: this.cardForm.value.to,
        distance: this.cardForm.value.distance
      };
      let userEntries = [...this.cardEntries];
      const totalDistance = this.form.get('googleKm')?.value || 0;
      if (userEntries.length > 0 && userEntries[userEntries.length - 1].to === this.form.get('toGeoName')?.value) {
        userEntries = userEntries.slice(0, -1);
      }
      userEntries = [...userEntries, newEntry];
      const usedDistance = userEntries.reduce((sum, e) => sum + (e.distance || 0), 0);
      const lastTo = userEntries.length > 0 ? userEntries[userEntries.length - 1].to : this.form.get('fromGeoName')?.value;
      let autoRow = null;
      if (lastTo !== this.form.get('toGeoName')?.value && lastTo !== this.form.get('fromGeoName')?.value) {
        autoRow = {
          from: lastTo,
          to: this.form.get('toGeoName')?.value,
          distance: Math.max(totalDistance - usedDistance, 0)
        };
      }
      this.cardEntries = autoRow ? [...userEntries, autoRow] : [...userEntries];

      this.cardForm.reset();
      this.setCardFormFromField();
      if (this.cardEntries.length === 0) {
        this.cardForm.get('from')?.setValue(this.form.get('fromGeoName')?.value);
      } else {
        const lastUserEntry = this.cardEntries.length > 1 && autoRow ? this.cardEntries[this.cardEntries.length - 2] : this.cardEntries[this.cardEntries.length - 1];
        this.cardForm.get('from')?.setValue(lastUserEntry.to);
      }
      this.cdr.detectChanges();
    } else {
      this.cardForm.markAllAsTouched();
    }
  }

  form!: FormGroup;
  selectedGeoTypeLabel: string | null = null;
  selectedTransportModeLabel: string | null = null;
  selectedGeoTypeData: any = null;
  selectedTransportModeData: any = null;
  geoTypeEndpoints: { [key: string]: GeoTypeSearchConfig } = {
    'State': { endpoint: STATE_ENDPOINTS.GET_ALL, field: 'name' },
    'City': { endpoint: CITY_ENDPOINTS.GET_ALL, field: 'name' },
    'Country': { endpoint: COUNTRY_ENDPOINTS.GET_ALL, field: 'name' },
    'ShipPoint': { endpoint: SHIP_POINT_ENDPOINTS.GET_ALL, field: 'name' }
  };

  get geoNameDropdownConfig(): { endpoint: string; field: string; payload: any } | null {
    const label = this.selectedGeoTypeLabel;
    const config = label ? this.geoTypeEndpoints[label] : null;
    if (!config) return null;
    return {
      endpoint: config.endpoint,
      field: config.field,
      payload: { _geoType: label }
    };
  }

  private loadAndPatchEditModel(): void {
    if (!this.model?.id || this.isInitialEditPatchDone) return;

    const detailPayload = {
      include: {
        geoType: { select: { id: true, codeValue: true } },
        transportMode: { select: { id: true, codeValue: true } },
        via: true
      }
    };

    this.transportRouteService.detailTransportRoute<any>(this.model.id, detailPayload).subscribe((res: any) => {
      const detail = res?.data?.data ?? res?.data ?? res;
      if (!detail) return;
      this.patchFormFromDetail(detail);
    });
  }

  private patchFormFromDetail(detail: any): void {
    const fromLat = detail?.fromGoogleLoc?.latitude ?? detail?.fromLatitude ?? null;
    const fromLng = detail?.fromGoogleLoc?.longitude ?? detail?.fromLongitude ?? null;
    const toLat = detail?.toGoogleLoc?.latitude ?? detail?.toLatitude ?? null;
    const toLng = detail?.toGoogleLoc?.longitude ?? detail?.toLongitude ?? null;

    this.selectedGeoTypeLabel = detail.geoType?.codeValue ?? null;
    this.selectedTransportModeLabel = detail.transportMode?.codeValue ?? null;
    this.selectedGeoTypeData = detail.geoType ?? null;
    this.selectedTransportModeData = detail.transportMode ?? null;

    this.form.patchValue(
      {
        name: detail.name ?? null,
        geoType: detail.geoType?.id ?? detail.geoTypeId ?? null,
        fromGeoName: detail.fromGeoName ?? null,
        toGeoName: detail.toGeoName ?? null,
        transportMode: detail.transportMode?.id ?? detail.transportModeId ?? null,
        fromLatitude: fromLat,
        fromLongitude: fromLng,
        toLatitude: toLat,
        toLongitude: toLng,
        googleKm: detail.googleKm ?? null,
        routeKm: detail.routeKm ?? null,
        t_days: detail.t_days ?? null,
        t_hrs: detail.t_hrs ?? null,
        user_days: detail.user_days ?? null,
        user_hrs: detail.user_hrs ?? null
      },
      { emitEvent: false }
    );

    this.userHrsModel = this.form.get('user_hrs')?.value ?? 0;

    if (detail.via) {
      this.cardEntries = detail.via.map((v: any) => ({
        from: v.from,
        to: v.to,
        distance: v.kilometers
      }));
    }

    this.isInitialEditPatchDone = true;
    if (this.mode === 'view') {
      this.form.disable();
    }
    this.cdr.markForCheck();
    setTimeout(() => this.setCardFormFromField(), 0);
  }

  public utilityService: UtilityService;
  constructor(
    private cdr: ChangeDetectorRef,
    private transportRouteService: TransportRouteService,
    private router: Router,
    private _utilityService: UtilityService
  ) {
    this.utilityService = _utilityService;

    const nav = this.router.getCurrentNavigation();
    const info = nav?.extras?.info || (nav?.extras as any)?.info || nav?.extras?.state;
    if (info) {
      if (info.initialValue !== undefined) {
        this.model = info.initialValue;
      }
      if (info.mode !== undefined) {
        this.mode = info.mode;
      } else if (info.viewOnly !== undefined) {
        this.mode = info.viewOnly ? 'view' : 'edit';
      }
      if (info.returnUrl !== undefined) {
        this.returnUrl = info.returnUrl;
      }
    }
  }

  onGeoTypeSelect(item: any): void {
    this.selectedGeoTypeLabel = item?.codeValue ?? null;
    this.selectedGeoTypeData = item ?? null;
    this.form.patchValue({ fromGeoName: null, toGeoName: null }, { emitEvent: false });
    this.fromShipPointLatLng = { lat: 0, lng: 0 };
    this.toShipPointLatLng = { lat: 0, lng: 0 };
  }

  onTransportModeSelect(item: any): void {
    this.selectedTransportModeLabel = item?.codeValue ?? null;
    this.selectedTransportModeData = item ?? null;
    this.triggerKilometerApi();
  }

  onFromGeonameChange(item: any): void {
    const fromGeoName = this.form.get('fromGeoName')?.value;
    if (!fromGeoName) return;
    if (item?.latitude != null && item?.longitude != null) {
      this.fromShipPointLatLng = { lat: item.latitude, lng: item.longitude };
      this.form.patchValue({ fromLatitude: item.latitude, fromLongitude: item.longitude });
    } else {
      this.transportRouteService.getLocation<any>(fromGeoName).subscribe((res: any) => {
        const loc = res?.data?.location;
        if (loc) {
          this.form.patchValue({ fromLatitude: loc.lat, fromLongitude: loc.lng });
        }
      });
    }
    this.triggerKilometerApi();
  }

  onToGeonameChange(item: any): void {
    const toGeoName = this.form.get('toGeoName')?.value;
    if (!toGeoName) return;
    if (item?.latitude != null && item?.longitude != null) {
      this.toShipPointLatLng = { lat: item.latitude, lng: item.longitude };
      this.form.patchValue({ toLatitude: item.latitude, toLongitude: item.longitude });
    } else {
      this.transportRouteService.getLocation<any>(toGeoName).subscribe((res: any) => {
        const loc = res?.data?.location;
        if (loc) {
          this.form.patchValue({ toLatitude: loc.lat, toLongitude: loc.lng });
        }
      });
    }
    this.triggerKilometerApi();
  }

  triggerKilometerApi = () => {
    const fromLat = this.form.get('fromLatitude')?.value;
    const fromLng = this.form.get('fromLongitude')?.value;
    const toLat = this.form.get('toLatitude')?.value;
    const toLng = this.form.get('toLongitude')?.value;
    const modeLabel = this.selectedTransportModeLabel;
    if (fromLat != null && fromLng != null && toLat != null && toLng != null && modeLabel) {
      this.transportRouteService.getKilometer<any>(`${fromLat},${fromLng}`, `${toLat},${toLng}`, modeLabel).subscribe((res: any) => {
        const data = res?.data;
        const patch: any = {};
        if (data?.distance) {
          if (this.form.get('googleKm')?.value !== data.distance.kilometers) {
            patch.googleKm = data.distance.kilometers || null;
          }
        }
        if (data?.duration) {
          const seconds = data.duration.value || 0;
          const totalHours = Math.floor(seconds / 3600);
          const days = Math.floor(totalHours / 24);
          const hours = totalHours % 24;
          if (this.form.get('t_days')?.value !== days) patch.t_days = days;
          if (this.form.get('t_hrs')?.value !== hours) patch.t_hrs = hours;
        }
        if (Object.keys(patch).length > 0) {
          this.form.patchValue(patch, { emitEvent: false });
        }
      });
    }
  };

  goBack(): void {
    const returnUrl = 'masterData/operation/service-network-leg';
    this.router.navigate([returnUrl]);
  }

  ngOnInit() {
    this.form = new FormBuilder().group({
      name: ['', [Validators.required]],
      geoType: [null, [Validators.required]],
      fromGeoName: ['', [Validators.required]],
      toGeoName: ['', [Validators.required]],
      transportMode: [null, [Validators.required]],
      fromLatitude: [null],
      fromLongitude: [null],
      toLatitude: [null],
      toLongitude: [null],
      googleKm: [null, [Validators.required, Validators.min(0)]],
      routeKm: [null, [Validators.required, Validators.min(0)]],
      t_days: [null, [Validators.min(0)]],
      t_hrs: [null, [Validators.min(0)]],
      user_days: [null, [Validators.min(0)]],
      user_hrs: [null, [Validators.min(0)]],
    }, {
      validators: [
        geoNamesNotSameValidator(),
        routeDistanceWithin10PercentValidator(),
        userTimeWithinRangeValidator(),
        atLeastOneRequiredValidator(['t_days', 't_hrs'], 'googleTimeRequired'),
        atLeastOneRequiredValidator(['user_days', 'user_hrs'], 'userTimeRequired'),
      ]
    });

    this.userHrsModel = this.form?.get('user_hrs')?.value ?? 0;

    function userTimeWithinRangeValidator(): ValidatorFn {
      return (group: AbstractControl): ValidationErrors | null => {
        const googleDays = group.get('t_days')?.value ?? 0;
        const googleHours = group.get('t_hrs')?.value ?? 0;
        const googleTotalHours = (googleDays * 24) + googleHours;
        const userDays = group.get('user_days')?.value ?? 0;
        const userHours = group.get('user_hrs')?.value ?? 0;
        const userTotalHours = (userDays * 24) + userHours;
        if (googleTotalHours === 0) return null;
        const min = Math.floor(googleTotalHours * 0.9);
        const max = Math.ceil(googleTotalHours * 1.1);
        if (userTotalHours > max) return { userDaysOutOfRange: true };
        if (userTotalHours < min) return { userHoursOutOfRange: true };
        return null;
      };
    }

    this.cardForm = new FormBuilder().group({
      from: ['', Validators.required],
      to: ['', Validators.required],
      distance: [null, [Validators.required, this.distanceLimitValidator()]]
    }, { validators: fromToNotSameValidator() });

    if ((this.mode === 'edit' || this.mode === 'view') && this.model?.id) {
      this.loadAndPatchEditModel();
    }

    this.cardForm.get('from')?.setValue(this.form.get('fromGeoName')?.value);
    this.form.get('fromGeoName')?.valueChanges.subscribe((fromGeoName: string) => {
      if (this.cardEntries.length === 0) {
        this.cardForm.get('from')?.setValue(fromGeoName);
      }
    });
    this.setCardFormFromField();
  }

  onCancel() {
    this.goBack();
  }

  onSubmit() {
    if (this.form.valid) {
      const viaEntries = this.cardTableData
        .filter(e => (e.distance ?? 0) > 0)
        .map(e => ({ from: e.from, to: e.to, kilometers: e.distance ?? 0 }));

      const payload: TransportRoutePayload = {
        name: this.routeNameDisplay,
        fromGeoName: this.form.get('fromGeoName')?.value,
        fromGoogleLoc: {
          latitude: this.form.get('fromLatitude')?.value,
          longitude: this.form.get('fromLongitude')?.value
        },
        toGeoName: this.form.get('toGeoName')?.value,
        toGoogleLoc: {
          latitude: this.form.get('toLatitude')?.value,
          longitude: this.form.get('toLongitude')?.value
        },
        transportModeId: this.form.get('transportMode')?.value,
        googleKm: this.form.get('googleKm')?.value,
        routeKm: this.form.get('routeKm')?.value,
        t_hrs: this.form.get('t_hrs')?.value,
        t_days: this.form.get('t_days')?.value,
        geoTypeId: this.form.get('geoType')?.value,
        user_days: this.form.get('user_days')?.value,
        user_hrs: this.form.get('user_hrs')?.value
      };
      if (viaEntries.length > 0) {
        payload.via = viaEntries;
      }

      if (this.mode === 'edit' && this.model && this.model.id) {
        this.transportRouteService.updateTransportRoute(this.model.id, payload).subscribe({
          next: () => {
            this.goBack();
          }
        });
      } else {
        this.transportRouteService.addTransportRoute(payload).subscribe({
          next: () => {
            this.goBack();
          }
        });
      }
    } else {
      this.form.markAllAsTouched();
    }
  }

  get routeNameDisplay(): string {
    const fromGeo = this.form.get('fromGeoName')?.value;
    const toGeo = this.form.get('toGeoName')?.value;
    const modeLabel = this.selectedTransportModeLabel ?? '';
    if (fromGeo && toGeo) {
      let route = `${fromGeo} to ${toGeo}`;
      if (modeLabel) {
        route += ` – ${modeLabel}`;
      }
      if (this.cardEntries.length > 1) {
        const manualEntries = this.cardEntries.slice(0, -1);
        const viaPoints = manualEntries.map(seg => seg.to).filter((v, i, arr) => arr.indexOf(v) === i);
        if (viaPoints.length > 0) {
          route += ' via ' + viaPoints.join(', ');
        }
      }
      return route;
    }
    return '';
  }

  get cardTableData() {
    if (this.cardEntries.length === 0) return [];
    const totalDistance = this.form.get('googleKm')?.value || 0;
    const usedDistance = this.cardEntries.reduce((sum, e) => sum + (e.distance || 0), 0);
    const lastTo = this.cardEntries[this.cardEntries.length - 1].to;
    if (lastTo === this.form.get('toGeoName')?.value || lastTo === this.form.get('fromGeoName')?.value) {
      return [...this.cardEntries];
    }
    const remainingDistance = Math.max(totalDistance - usedDistance, 0);
    const autoRow = {
      from: lastTo,
      to: this.form.get('toGeoName')?.value,
      distance: remainingDistance
    };
    return [...this.cardEntries, autoRow];
  }

  deleteCardEntry(index: number) {
    if (index < 0 || index >= this.cardEntries.length) return;
    const deletedFrom = this.cardEntries[index].from;
    this.cardEntries.splice(index, 1);
    if (this.cardEntries.length < 2) {
      this.cardEntries = [];
    } else if (index < this.cardEntries.length) {
      this.cardEntries[index].from = deletedFrom;
    }
    this.setCardFormFromField();
    this.cdr.detectChanges();
  }

  setCardFormFromField() {
    if (this.cardEntries.length > 0) {
      this.cardForm.get('from')?.setValue(this.cardEntries[this.cardEntries.length - 1].from);
    } else {
      this.cardForm.get('from')?.setValue(this.form.get('fromGeoName')?.value);
    }
    this.cdr.detectChanges();
  }

  distanceLimitValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = control.value;
      const googleKm = this.form?.get('googleKm')?.value;
      if (value == null || value === '') return null;
      if (value <= 0) return { distanceZero: true };
      let lastEntryDistance = 0;
      if (this.cardEntries && this.cardEntries.length > 0) {
        const lastUserIndex = this.cardEntries.length > 1 && this.cardEntries[this.cardEntries.length - 1].to === this.form.get('toGeoName')?.value
          ? this.cardEntries.length - 2
          : this.cardEntries.length - 1;
        if (lastUserIndex >= 0) {
          lastEntryDistance = this.cardEntries[lastUserIndex].distance || 0;
        }
      }
      if (googleKm != null && (lastEntryDistance + value > googleKm)) {
        return { distanceSumExceedsGoogle: true };
      }
      if (googleKm != null && value > googleKm) return { distanceExceedsGoogle: true };
      return null;
    };
  }
}

export function fromToNotSameValidator(): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const from = group.get('from')?.value;
    const to = group.get('to')?.value;
    if (from && to && from === to) {
      return { fromToSame: true };
    }
    return null;
  };
}

export function geoNamesNotSameValidator(): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const fromGeoName = group.get('fromGeoName')?.value;
    const toGeoName = group.get('toGeoName')?.value;
    if (fromGeoName && toGeoName && fromGeoName === toGeoName) {
      return { geoNamesSame: true };
    }
    return null;
  };
}

export function routeDistanceWithin10PercentValidator(): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const googleKm = group.get('googleKm')?.value;
    const routeKm = group.get('routeKm')?.value;
    if (googleKm != null && routeKm != null && googleKm !== '' && routeKm !== '') {
      const min = googleKm * 0.9;
      const max = googleKm * 1.1;
      if (routeKm < min || routeKm > max) {
        return { routeDistanceOutOfRange: true };
      }
    }
    return null;
  };
}

export function atLeastOneRequiredValidator(controlNames: readonly string[], errorKey: string): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const hasAny = controlNames.some((name) => {
      const value = group.get(name)?.value;
      return value !== null && value !== undefined && value !== '';
    });
    return hasAny ? null : { [errorKey]: true };
  };
}