import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { BULK_UPLOAD_ENDPOINTS } from '@/apiEndPoint';
import { HttpHeaders } from '@angular/common/http';

@Injectable({
    providedIn: 'root'
})
export class UploadService {
    private readonly apiClient = inject(ApiClientService);

    sampleDownload(data: any): Observable<{ status: string; data: any }> {
        return this.apiClient.post<{ status: string; data: any }>(
            `${BULK_UPLOAD_ENDPOINTS['SAMPLE_FILE']}`, data
        );
    }
    bulkExcelUpload(data: any): Observable<{ status: string; data: any }> {
        return this.apiClient.post<{ status: string; data: any }>(
            `${BULK_UPLOAD_ENDPOINTS['UPLOAD_EXCEL']}`, data
        );
    }
    downloadTempFile(tempId: string): Observable<any> {
        return this.apiClient.get<any>(
            `${BULK_UPLOAD_ENDPOINTS['DOWNLOAD_TEMP']}/${tempId}`
        );
    }
    uploadData(data: any, id: string): Observable<{ status: string; data: any }> {
        return this.apiClient.post<{ status: string; data: any }>(
            `${BULK_UPLOAD_ENDPOINTS['UPLOAD_DATA']}/${id}`, data
        );
    }
    getBulkUpload(payload: any): Observable<any> {
        return this.apiClient.post(`${BULK_UPLOAD_ENDPOINTS['GET_ALL']}`, payload);
    }
    updateTempData(data: any, tempId: string): Observable<{ status: string; data: any }> {
        return this.apiClient.put<{ status: string; data: any }>(
            `${BULK_UPLOAD_ENDPOINTS['UPDATE_TEMP_DATA']}/${tempId}`,
            data
        );
    }

    deleteTempData(tempId: string, data: any): Observable<{ status: string; data: any }> {
        return this.apiClient.delete<{ status: string; data: any }>(
            `${BULK_UPLOAD_ENDPOINTS['DELETE_TEMP_DATA']}/${tempId}`, 'api',
            { body: data }
        );
    }

    downloadUploadFile(tempId: string): Observable<any> {
        return this.apiClient.get<any>(
            `${BULK_UPLOAD_ENDPOINTS['DOWNLOAD_UPLOAD_FILE']}/${tempId}`
        );
    }

}
