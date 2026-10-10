import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import { GlobalSnackbarService } from '@/shared/components/global-snackbar/global-snackbar.service';
import { ExternalJobSheetService } from './external-job-sheet.service';
import type { ExternalJobSheetPayload } from './external-js.interfaces';

/**
 * PdfExtractionStateService
 *
 * Orchestrates background AI invoice extraction for the External Job Sheet
 * feature. Uses GlobalSnackbarService to surface progress/result to the user
 * in a navigation-persistent snackbar.
 */
@Injectable({ providedIn: 'root' })
export class PdfExtractionStateService {
  private readonly service  = inject(ExternalJobSheetService);
  private readonly router   = inject(Router);
  private readonly snackbar = inject(GlobalSnackbarService);

  // Holds the resolved payload so the snackbar action can navigate with it
  private _resolvedPayload: ExternalJobSheetPayload | null = null;

  // ── Public entry point ───────────────────────────────────────────────────

  startExtraction(file: File, templateName: string): void {
    this._resolvedPayload = null;

    this.snackbar.show({
      status: 'loading',
      title: 'Extracting invoice data…',
      subtitle: 'This may take 1–2 minutes. You can continue working.',
      badge: templateName,
    });

    const formData = new FormData();
    formData.append('pdf', file);
    formData.append('template_name', templateName);

    this.service.extractInvoice(formData).pipe(
      switchMap((res: any) => {
        const data = res?.data ?? {};
        const mergedData = this._mergePages(data);

        this.snackbar.update({ title: 'Resolving vendor & vehicle…' });

        const vendorQuery    = (mergedData.vandor_name || mergedData.vendor_name || mergedData.vandor_gstin || mergedData.vendor_gstin || '').trim();
        const vehicleRegNo   = (mergedData.vehicle_registration_no || '').trim();
        const serviceTypeStr = (mergedData.serviceType || '').trim();

        const vendor$ = vendorQuery
          ? this.service.searchVendor(vendorQuery).pipe(catchError(() => of(null)))
          : of(null);
        const vehicle$ = vehicleRegNo
          ? this.service.searchVehicleByRegNo(vehicleRegNo).pipe(catchError(() => of(null)))
          : of(null);
        const svcType$ = serviceTypeStr
          ? this.service.searchServiceTypeByValue(serviceTypeStr).pipe(catchError(() => of(null)))
          : of(null);

        return forkJoin({ vendor: vendor$, vehicle: vehicle$, svcType: svcType$ }).pipe(
          map(({ vendor, vehicle, svcType }) => {
            const vendorRecord  = vendor?.data?.data?.[0]  ?? null;
            const vehicleRecord = vehicle?.data?.data?.[0] ?? null;
            const svcRecord     = svcType?.data?.data?.[0]  ?? null;

            const vName    = vendorRecord?.nameCode || mergedData.vandor_name   || mergedData.vendor_name   || '';
            const vAddress = vendorRecord?.address  || mergedData.vandor_address || mergedData.vendor_address || '';
            const vPhone   = vendorRecord?.phone    || mergedData.vandor_phone   || mergedData.vendor_phone   || '';
            const vEmail   = vendorRecord?.email    || mergedData.vandor_email   || mergedData.vendor_email   || '';
            const vGstin   = vendorRecord?.gstin    || mergedData.vandor_gstin   || mergedData.vendor_gstin   || '';
            const vState   = vendorRecord?.state    || mergedData.vandor_state   || mergedData.vendor_state   || '';

            return {
              ...mergedData,
              vendorId:       vendorRecord?.id  ?? mergedData.vendorId    ?? null,
              vendor_name:    vName,  vandor_name:    vName,
              vendor_address: vAddress, vandor_address: vAddress,
              vendor_phone:   vPhone, vandor_phone:   vPhone,
              vendor_email:   vEmail, vandor_email:   vEmail,
              vendor_gstin:   vGstin, vandor_gstin:   vGstin,
              vendor_state:   vState, vandor_state:   vState,
              vehicleId:      vehicleRecord?.id ?? mergedData.vehicleId    ?? null,
              serviceTypeId:  svcRecord?.id     ?? mergedData.serviceTypeId ?? null,
            } as ExternalJobSheetPayload;
          })
        );
      }),
      catchError((err) => {
        console.error('[PdfExtraction] Error:', err);
        this.snackbar.update({
          status: 'error',
          title: 'Extraction failed',
          subtitle: 'Could not read the invoice. Please try again or fill the form manually.',
        });
        throw err;
      })
    ).subscribe({
      next: (payload) => {
        this._resolvedPayload = payload;
        this.snackbar.update({
          status: 'done',
          title: 'Invoice ready',
          subtitle: 'Form is pre-filled and ready to review.',
          action: {
            label: 'Open',
            icon: 'pi pi-external-link',
            handler: () => this._navigateToForm(),
          },
        });
      },
      error: () => { /* handled in catchError */ }
    });
  }

  // ── Private helpers ───────────────────────────────────────────────────────

  private _navigateToForm(): void {
    if (!this._resolvedPayload) return;
    this.snackbar.dismiss();
    this.router.navigate(['/fleet-maintenance/external-job-sheet/form'], {
      info: {
        initialValue: this._resolvedPayload,
        returnUrl: '/fleet-maintenance/external-job-sheet',
        viewOnly: false,
        fromPdf: true,
      }
    } as any);
  }

  /**
   * Merges page1…pageN into one flat object.
   * Arrays (item-parts, job_work_labour_work) are concatenated.
   * Scalar fields: first non-empty value wins.
   */
  private _mergePages(data: Record<string, any>): any {
    const pages = Object.keys(data)
      .filter(k => k.startsWith('page'))
      .sort()
      .map(k => data[k]);

    if (!pages.length) return data;

    const merged: any = {};
    for (const page of pages) {
      for (const [key, value] of Object.entries(page)) {
        if (key === 'item-parts' || key === 'job_work_labour_work') {
          if (!merged[key]) merged[key] = [];
          if (Array.isArray(value) && value.length) merged[key] = [...merged[key], ...value];
        } else {
          if (merged[key] === undefined || merged[key] === '' || merged[key] === null) {
            if (value !== '' && value !== null && value !== undefined) merged[key] = value;
          }
        }
      }
    }
    return merged;
  }
}
