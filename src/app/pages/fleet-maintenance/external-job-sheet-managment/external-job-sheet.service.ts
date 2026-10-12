import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { HttpHeaders } from '@angular/common/http';
import { ApiClientService } from '@/core/api/api-client.service';
import { EXTERNAL_JOB_SHEET_ENDPOINTS, TRIPSHEET_ENDPOINTS, VEHICLE_ENDPOINTS } from '@/apiEndPoint';
import type { ExternalJobSheetPayload } from './external-js.interfaces';

/** Shared HTTP options that suppress the global loading overlay. */
const NO_LOADER_OPTS = { headers: new HttpHeaders({ 'X-No-Loader': '1' }) };

@Injectable({ providedIn: 'root' })
export class ExternalJobSheetService {
  private apiClient = inject(ApiClientService);

  // â”€â”€ Standard CRUD â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  getAll(payload: any): Observable<any> {
    return this.apiClient.post<any>(EXTERNAL_JOB_SHEET_ENDPOINTS.GET_ALL, payload);
  }

  getDetail(id: string): Observable<any> {
    const payload = {
      include: {
        status: { select: { codeValue: true } },
        attachments: true,
      }
    };
    return this.apiClient.post<any>(`${EXTERNAL_JOB_SHEET_ENDPOINTS.GET_DETAIL}/${id}`, payload);
  }

  add(payload: ExternalJobSheetPayload): Observable<any> {
    return this.apiClient.post<any>(EXTERNAL_JOB_SHEET_ENDPOINTS.ADD, payload);
  }

  update(id: string, payload: Partial<ExternalJobSheetPayload>): Observable<any> {
    return this.apiClient.put<any>(`${EXTERNAL_JOB_SHEET_ENDPOINTS.UPDATE}/${id}`, payload);
  }

  delete(id: string): Observable<any> {
    return this.apiClient.delete<any>(`${EXTERNAL_JOB_SHEET_ENDPOINTS.DELETE}/${id}`);
  }

  // â”€â”€ Trip sheet (for driver info lookup when vehicle is selected) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  getLastTripSheetForVehicle(vehicleNumber: string): Observable<any> {
    const payload: any = {
      page: 1, limit: 1, sortBy: 'toDate', sortOrder: 'desc',
      filters: { vehicle: { vehicleNumber: vehicleNumber } },
      select: {
        tripSheetNumber: true,
        status: { select: { codeValue: true } },
        driver: { select: { nameCode: true, id: true, licenseNumber: true, licenseValidTill: true } }
      }
    };
    return this.apiClient.post<any>(TRIPSHEET_ENDPOINTS.GET_ALL, payload);
  }

  // â”€â”€ AI Invoice Extraction â€” POST ai/extract-invoice â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  extractInvoice(formData: FormData): Observable<any> {
    return this.apiClient.post<any>(EXTERNAL_JOB_SHEET_ENDPOINTS.UPLOAD_PDF, formData, 'api', NO_LOADER_OPTS);
  }

  // â”€â”€ Vehicle lookup by registration number â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  searchVehicleByRegNo(registrationNo: string): Observable<any> {
    const payload = {
      page: 1, limit: 1,
      select: {
        id: true,
        vehicleNumber: true,
        totalTyres: true,
        make: { select: { nameCode: true } },
        model: { select: { modelName: true } }
      },
      filters: { vehicleNumber: registrationNo }
    };
    return this.apiClient.post<any>(VEHICLE_ENDPOINTS.GET_ALL, payload, 'api', NO_LOADER_OPTS);
  }

  // â”€â”€ Vendor lookup by name or GSTIN â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  searchVendor(vendorName: string): Observable<any> {
    const payload = {
      page: 1, limit: 1,
      select: {
        id: true,
        nameCode: true,
        address: true,
        phone: true,
        email: true,
        gstin: true,
        state: true
      },
      filters: {
        nameCode: { contains: vendorName }
      }
    };
    return this.apiClient.post<any>('vendor/search-vendor', payload, 'api', NO_LOADER_OPTS);
  }

  // â”€â”€ Service type lookup by string value â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

  searchServiceTypeByValue(serviceTypeValue: string): Observable<any> {
    const payload = {
      page: 1, limit: 1,
      select: { id: true, codeValue: true },
      filters: { codeType: 'JobSheetType', codeValue: { contains: serviceTypeValue } }
    };
    return this.apiClient.post<any>('quick/search-generalCode', payload, 'api', NO_LOADER_OPTS);
  }
}

