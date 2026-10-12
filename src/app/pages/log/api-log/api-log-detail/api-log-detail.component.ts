import { Component, inject, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { CommonModule } from '@angular/common';
import { Subject, takeUntil } from 'rxjs';
import { LogService } from '../../log.service';
import { TableModule } from 'primeng/table';
import { SkeletonModule } from 'primeng/skeleton';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';

@Component({
  selector: 'app-api-log-detail',
  standalone: true,
  imports: [
    CommonModule,
    TableModule,
    SkeletonModule,
    IconFieldModule,
    InputIconModule,
    InputTextModule
  ],
  templateUrl: './api-log-detail.component.html',
  styleUrl: './api-log-detail.component.scss'
})
export class ApiLogDetailComponent implements OnInit, OnDestroy {
  private logService = inject(LogService);
  private route = inject(ActivatedRoute);
  private destroy$ = new Subject<void>();

  logId: string = '';
  isLoading = false;
  hasError = false;
  errorMessage = '';
  apiName: string = '';
  columns: { field: string; header: string }[] = [];
  rowData: any[] = [];
  globalFilterFields: string[] = [];
  skeletonRows = Array(8).fill(null);

  ngOnInit(): void {
    this.route.params.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      this.logId = params['id'];
      if (this.logId) {
        this.loadDetail();
      }
    });
  }

  loadDetail(): void {
    this.isLoading = true;
    this.hasError = false;
    this.rowData = [];
    this.columns = [];

    this.logService
      .detailApiLog(this.logId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: any) => {
          this.isLoading = false;
          const data = response?.data?.data;

          if (!data) {
            this.hasError = true;
            this.errorMessage = 'No data received from server.';
            return;
          }

          this.apiName = data.apiName || '';

          const responseBody = data.responseBody || {};
          const tableData = this.extractArrayData(responseBody);

          if (tableData.length === 0) {
            this.hasError = true;
            this.errorMessage = 'No records found in response data.';
            return;
          }

          this.columns = Object.keys(tableData[0]).map((key) => ({
            field: key,
            header: this.formatHeader(key)
          }));
          this.globalFilterFields = this.columns.map((c) => c.field);
          this.rowData = tableData;
        },
        error: (err: any) => {
          this.isLoading = false;
          this.hasError = true;
          this.errorMessage =
            err?.error?.message || 'Failed to load details. Please try again.';
        }
      });
  }

  private extractArrayData(responseBody: any): any[] {
    for (const key of Object.keys(responseBody)) {
      if (Array.isArray(responseBody[key]) && responseBody[key].length > 0) {
        return responseBody[key];
      }
    }
    return [];
  }

  private formatHeader(key: string): string {
    return key
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, (s) => s.toUpperCase())
      .trim();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}