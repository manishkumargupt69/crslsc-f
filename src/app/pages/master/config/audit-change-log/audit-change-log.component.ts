import { Component, inject } from '@angular/core';
import { ConfigService } from '../config.service';
import { MasterListComponent } from "@/shared/master-list.component";

@Component({
  selector: 'app-audit-change-log',
  imports: [MasterListComponent],
  templateUrl: './audit-change-log.component.html',
  styleUrl: './audit-change-log.component.scss'
})
export class AuditChangeLogComponent {
  private config_Service = inject(ConfigService);

  rowData: any[] = [];
  totalItems: number = 0;
  lastPayload: any = { page: 1, limit: 25, search: '', sortBy: '', sortOrder: '' };

  columnDefs = [];
  defaultColDef = {
    resizable: true,
    editable: true,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150,
    suppressSorting: false,
    suppressFilterSync: true,
  };

  gridOptions = {
    rowSelection: {
      mode: 'multiRow',
      checkboxes: true,
      headerCheckbox: true
    }
  };
  exportFn = (payload: any) => this.config_Service.getChangeAuditLog(payload);
  ngOnInit() {
    this.getData(this.lastPayload);
  }

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    this.getData(this.lastPayload);
  }


  getData(payload: any) {
    const apiPayload = {
      page: payload.page,
      limit: payload.limit,
      ...(payload.search ? { search: { name: payload.search } } : {}),
      ...(payload.sortBy ? { sortBy: payload.sortBy } : { sortBy: 'changedAt' }),
      ...(payload.sortOrder ? { sortOrder: payload.sortOrder } : { sortOrder: 'desc' }),
      ...(payload.filters ? { filters: payload.filters } : {})
    };
    this.config_Service.getChangeAuditLog(apiPayload).subscribe(response => {
      this.rowData = response?.data?.data || [];
      this.totalItems = response?.data?.totalRecords || 0;
    });
  }

}
