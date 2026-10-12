import { Injectable } from '@angular/core';
import { HttpClient, HttpEventType, HttpRequest, HttpEvent } from '@angular/common/http';
import { Observable, BehaviorSubject } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { environment } from '../../../../environment/environment';

export interface UploadProgress {
  loaded: number;
  total: number;
  percentage: number;
}

export interface UploadResponse {
  status: string;
  message: string;
  data: Array<{
    fileName: string;
    gcsPath: string;
    signedUrl: string;
    id?: string;
  }>;
}

@Injectable({
  providedIn: 'root'
})
export class FileUploadService {
  private baseUrl = environment.baseUrls.api || 'http://localhost:5012';

  constructor(private http: HttpClient) { }

  /**
   * Upload files with progress tracking
   * @param formData FormData containing files and metadata
   * @param progressCallback Optional callback for progress updates
   * @returns Observable with upload response
   */
  uploadFile(
    formData: FormData,
    progressCallback?: (progress: number) => void
  ): Observable<UploadResponse> {
    const url = `${this.baseUrl}/document/upload`.replace(/([^:])\/\//g, '$1/');

    const req = new HttpRequest('POST', url, formData, {
      reportProgress: true,
      responseType: 'json'
    });

    return this.http.request(req).pipe(
      map((event: HttpEvent<any>) => {
        switch (event.type) {
          case HttpEventType.UploadProgress:
            if (event.total) {
              const progress = Math.round(100 * event.loaded / event.total);
              if (progressCallback) {
                progressCallback(progress);
              }
            }
            break;
          case HttpEventType.Response:
            return event.body;
          default:
            return null;
        }
        return null;
      }),
      catchError(error => {
        console.error('Upload error:', error);
        throw error;
      })
    );
  }

  /**
   * Upload multiple files at once
   * @param files Array of File objects
   * @param referenceType Type of reference (e.g., 'CONTRACT', 'INVOICE')
   * @param documentType Type of document (e.g., 'CONTRACT', 'INVOICE')
   * @param referenceId ID of the reference entity
   * @param progressCallback Optional callback for progress updates
   * @returns Observable with upload response
   */
  uploadMultipleFiles(
    files: File[],
    referenceType: string = 'DOCUMENT',
    documentType: string = 'DOCUMENT',
    referenceId: string = 'temp-id',
    progressCallback?: (progress: number) => void
  ): Observable<UploadResponse> {
    const formData = new FormData();

    files.forEach(file => {
      formData.append('files', file);
    });

    formData.append('referenceType', referenceType);
    formData.append('documentType', documentType);
    formData.append('referenceId', referenceId);

    return this.uploadFile(formData, progressCallback);
  }

  /**
   * Upload a single file
   * @param file File object to upload
   * @param referenceType Type of reference
   * @param documentType Type of document
   * @param referenceId ID of the reference entity
   * @param progressCallback Optional callback for progress updates
   * @returns Observable with upload response
   */
  uploadSingleFile(
    file: File,
    referenceType: string = 'DOCUMENT',
    documentType: string = 'DOCUMENT',
    referenceId: string = 'temp-id',
    progressCallback?: (progress: number) => void
  ): Observable<UploadResponse> {
    return this.uploadMultipleFiles([file], referenceType, documentType, referenceId, progressCallback);
  }

  /**
   * Get file preview URL
   * @param gcsPath Google Cloud Storage path
   * @returns Observable with signed URL
   */
  getFilePreviewUrl(gcsPath: string): Observable<{ signedUrl: string }> {
    const url = `${this.baseUrl}/user/signed-url?path=${gcsPath}`.replace(/([^:])\/\//g, '$1/');
    return this.http.get<any>(url).pipe(
      map(res => ({
        signedUrl: res?.data?.signedUrl || res?.signedUrl || ''
      }))
    );
  }

  /**
   * Delete uploaded file
   * @param fileId ID of the file to delete
   * @returns Observable with deletion response
   */
  deleteFile(fileId: string): Observable<{ status: string; message: string }> {
    const url = `${this.baseUrl}/document/delete/${fileId}`.replace(/([^:])\/\//g, '$1/');
    return this.http.delete<{ status: string; message: string }>(url);
  }

  /**
   * Get file information
   * @param fileId ID of the file
   * @returns Observable with file information
   */
  getFileInfo(fileId: string): Observable<any> {
    const url = `${this.baseUrl}/document/info/${fileId}`.replace(/([^:])\/\//g, '$1/');
    return this.http.get<any>(url);
  }

  /**
   * Download file
   * @param gcsPath Google Cloud Storage path
   * @returns Observable with file blob
   */
  downloadFile(gcsPath: string): Observable<Blob> {
    const url = `${this.baseUrl}/document/download`.replace(/([^:])\/\//g, '$1/');
    return this.http.post(url, { gcsPath }, { responseType: 'blob' });
  }

  /**
   * Validate file before upload
   * @param file File to validate
   * @param maxSize Maximum file size in bytes
   * @param allowedTypes Array of allowed MIME types
   * @returns Validation result
   */
  validateFile(
    file: File,
    maxSize: number = 10000000,
    allowedTypes: string[] = []
  ): { valid: boolean; error?: string } {
    // Check file size
    if (file.size > maxSize) {
      return {
        valid: false,
        error: `File size must be less than ${this.formatFileSize(maxSize)}`
      };
    }

    // Check file type
    if (allowedTypes.length > 0 && !allowedTypes.includes(file.type)) {
      return {
        valid: false,
        error: `File type not allowed. Allowed types: ${allowedTypes.join(', ')}`
      };
    }

    return { valid: true };
  }

  /**
   * Format file size for display
   * @param bytes File size in bytes
   * @returns Formatted file size string
   */
  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Get file type icon class
   * @param fileType MIME type of the file
   * @returns PrimeNG icon class
   */
  getFileTypeIcon(fileType: string): string {
    if (fileType.startsWith('image/')) return 'pi pi-image';
    if (fileType === 'application/pdf') return 'pi pi-file-pdf';
    if (fileType.includes('word') || fileType.includes('document')) return 'pi pi-file-word';
    if (fileType.includes('excel') || fileType.includes('spreadsheet')) return 'pi pi-file-excel';
    if (fileType.includes('powerpoint') || fileType.includes('presentation')) return 'pi pi-file-powerpoint';
    if (fileType.includes('text')) return 'pi pi-file-text';
    if (fileType.includes('video')) return 'pi pi-video';
    if (fileType.includes('audio')) return 'pi pi-volume-up';
    return 'pi pi-file';
  }

  /**
   * Check if file is an image
   * @param fileType MIME type of the file
   * @returns True if file is an image
   */
  isImageFile(fileType: string): boolean {
    return fileType.startsWith('image/');
  }

  /**
   * Check if file is a PDF
   * @param fileType MIME type of the file
   * @returns True if file is a PDF
   */
  isPdfFile(fileType: string): boolean {
    return fileType === 'application/pdf';
  }

  /**
   * Check if file can be previewed in browser
   * @param fileType MIME type of the file
   * @returns True if file can be previewed
   */
  canPreviewFile(fileType: string): boolean {
    return this.isImageFile(fileType) ||
      this.isPdfFile(fileType) ||
      fileType.includes('text') ||
      fileType.includes('html');
  }
}
