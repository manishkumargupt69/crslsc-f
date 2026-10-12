import { Injectable, inject } from '@angular/core';
import { catchError, map, Observable, of } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { DUPLICATE_IMAGE_DASHBOARD_ENDPOINTS } from '@/apiEndPoint';
import {
  DuplicateDashboardUser,
  DuplicateDetailListRequest,
  DuplicateSummaryFilterPayload,
  DuplicateSummaryResponse,
  UserFolderDuplicateGroup
} from './duplicate-image-dashboard.models';

@Injectable({
  providedIn: 'root'
})
export class DuplicateImageDashboardDataService {
  private readonly apiClient = inject(ApiClientService);

  postUserOptions(payload: { clientId: number }): Observable<DuplicateDashboardUser[]> {
    return this.postUserFolderSummary({ clientId: payload.clientId }).pipe(
      map((response) => {
        const rows = response.data.rows || [];
        return rows
          .map((item) => ({
            id: item.userId,
            name: item.userName || item.userDisplay || item.userId
          }))
          .filter((item) => !!item.id)
          .sort((a, b) => a.name.localeCompare(b.name));
      }),
      catchError(() => of([]))
    );
  }

  postUserFolderSummary(payload: DuplicateSummaryFilterPayload): Observable<DuplicateSummaryResponse<UserFolderDuplicateGroup>> {
    return this.apiClient
      .post<any>(DUPLICATE_IMAGE_DASHBOARD_ENDPOINTS.SUMMARY_USER_FOLDER, this.buildSummaryApiPayload(payload))
      .pipe(
        map((response) => {
          const rows = this.extractRows(response).map((item: any) => {
            const folders = Array.isArray(item.folders)
              ? item.folders.map((folder: any) => ({
                  folderName: folder.folderName || folder.folder || '-',
                  duplicateCount: Number(folder.duplicateCount ?? folder.duplicateImageCount ?? folder.count ?? 0),
                  totalImages: Number(folder.totalImages ?? folder.total ?? 0),
                  countOfSets: Number(folder.countOfSets ?? folder.countOfSet ?? folder.setCount ?? 0),
                  maxDuplicate: Number(folder.maxDuplicate ?? folder.maxDuplicateCount ?? 0),
                  minDuplicate: Number(folder.minDuplicate ?? folder.minDuplicateCount ?? 0),
                  avgDuplicate: Number(folder.avgDuplicate ?? folder.averageDuplicate ?? folder.avgDuplicateSet ?? 0)
                }))
              : [];

            const userId = item.userId || item.userCode || item.code || '';
            const userName = item.userName || item.name || userId;

            return {
              userId,
              userName,
              userDisplay: item.userDisplay || `${userName} (${userId})`,
              totalDuplicateCount: Number(
                item.totalDuplicateCount ??
                  item.duplicateCount ??
                  folders.reduce((sum: number, folder: any) => sum + (folder.duplicateCount || 0), 0)
              ),
              folders
            };
          });

          return {
            data: {
              totalDuplicateImages: Number(this.extractTotalDuplicateImages(response, rows, 'totalDuplicateCount')),
              rows
            }
          };
        }),
        catchError(() => of({ data: { totalDuplicateImages: 0, rows: [] } }))
      );
  }

  postDetailList(payload: DuplicateDetailListRequest): Observable<any> {
    const isExportRequest = !!(payload.Excel || payload.Csv || payload.Pdf);

    const apiPayload = this.buildDetailApiPayload(payload);

    return this.apiClient
      .post<any>(DUPLICATE_IMAGE_DASHBOARD_ENDPOINTS.DETAIL_LIST, apiPayload)
      .pipe(
        map((response) => {
          if (isExportRequest) {
            return {
              data: {
                url: response?.data?.url || response?.url || ''
              }
            };
          }

          const rows = this.extractRows(response);

          const totalRecords = Number(response?.data?.totalRecords ?? response?.totalRecords ?? rows.length);
          const totalPages = Number(
            response?.data?.totalPages ??
              response?.totalPages ??
              Math.ceil(totalRecords / payload.limit)
          );
          const currentPage = Number(response?.data?.currentPage ?? response?.currentPage ?? payload.page);

          return {
            data: {
              data: rows,
              totalRecords,
              totalPages,
              currentPage
            }
          };
        }),
        catchError(() => {
          if (isExportRequest) {
            return of({ data: { url: '' } });
          }
          return of({ data: { data: [], totalRecords: 0, totalPages: 0, currentPage: payload.page || 1 } });
        })
      );
  }

  private buildSummaryApiPayload(payload: DuplicateSummaryFilterPayload): any {
    return {
      filters: {
        clientId: {
          equals: payload.clientId
        }
      },
      ...(payload.folderName ? { folderName: payload.folderName } : {}),
      ...(payload.source && payload.source !== 'ALL' ? { source: payload.source } : {}),
      ...(payload.userId ? { userId: payload.userId } : {})
    };
  }

  private buildDetailApiPayload(payload: DuplicateDetailListRequest): any {
    const { detailFilter, ...restPayload } = payload;

    return {
      detailFilter: {
        userId: detailFilter.userId,
        folderName: detailFilter.folderName
      },
      ...restPayload
    };
  }

  private extractRows(response: any): any[] {
    if (Array.isArray(response?.data?.rows)) {
      return response.data.rows;
    }
    if (Array.isArray(response?.data?.data)) {
      return response.data.data;
    }
    if (Array.isArray(response?.rows)) {
      return response.rows;
    }
    if (Array.isArray(response?.data)) {
      return response.data;
    }
    return [];
  }

  private extractTotalDuplicateImages(response: any, rows: any[], key = 'duplicateCount'): number {
    const totalFromApi = response?.data?.totalDuplicateImages ?? response?.totalDuplicateImages;
    if (typeof totalFromApi === 'number') {
      return totalFromApi;
    }

    return rows.reduce((sum, item) => sum + Number(item[key] || 0), 0);
  }

}
