import { Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { MasterListComponent } from '@/shared/master-list.component';
import { CommonModule } from '@angular/common';
import { ApiClientService } from '@/core/api/api-client.service';
import { GATE_PASS_ENDPOINTS } from '@/apiEndPoint';
import { PrintConfig } from '@/shared/services/print-preview.service';
import { FormsModule } from '@angular/forms';
import { primeNgModules } from '@/importPrimeNg';
import { MessageService } from 'primeng/api';

@Component({
  selector: 'app-gate-pass',
  standalone: true,
  imports: [CommonModule, MasterListComponent, FormsModule, primeNgModules],
  providers: [MessageService],
  templateUrl: './gate-pass.component.html',
  styleUrl: './gate-pass.component.scss'
})
export class GatePassComponent implements OnInit {
  private router = inject(Router);
  private apiClient = inject(ApiClientService);

  printConfig: PrintConfig = {
    endPoint: GATE_PASS_ENDPOINTS.GET_DETAIL,
    print: true
  };

  rowData: any[] = [];
  totalItems: number = 0;

  showAdd = false;
  showEdit = false;
  showDelete = false;
  showView = true;

  lastPayload: any = { page: 1, limit: 10 };

  defaultColDef = {
    resizable: true,
    sortable: true,
    filter: true,
    flex: 1,
    minWidth: 150,
  };

  gridOptions = {
    rowSelection: {
      mode: 'singleRow'
    },
  };

  ngOnInit() {
    this.onTablePayload(this.lastPayload);
  }

  onTablePayload(payload: any) {
    this.lastPayload = { ...this.lastPayload, ...payload };
    const requestPayload = {
      ...this.lastPayload,
      include: {
        location: { select: { nameCode: true } },
        store: { select: { storeName: true } },
        vendor: { select: { nameCode: true } },
        purpose: { select: { codeValue: true } },
        status: { select: { codeValue: true } },
      }
    };

    this.apiClient.post<any>(GATE_PASS_ENDPOINTS.GET_ALL, requestPayload).subscribe({
      next: (res) => {
        if (res?.status === 'success' && res?.data) {
          this.rowData = res.data.data || [];
          this.totalItems = res.data.totalRecords || 0;
        }
      },
      error: () => {
        this.rowData = [];
        this.totalItems = 0;
      }
    });
  }

  addData() {
    this.router.navigate(['/fleet-maintenance/tyre-fleet-managment/gate-pass/form'], {
      info: {
        returnUrl: this.router.url,
        viewOnly: false
      },
      state: {
        info: {
          returnUrl: this.router.url,
          viewOnly: false
        }
      }
    } as any);
  }

  editData(item: any) {
    if (!item) return;
    const selected = Array.isArray(item) ? item[0] : item;
    if (!selected || !selected.id) return;

    this.router.navigate(['/fleet-maintenance/tyre-fleet-managment/gate-pass/form', selected.id], {
      info: {
        returnUrl: this.router.url,
        initialValue: selected,
        viewOnly: false
      },
      state: {
        info: {
          returnUrl: this.router.url,
          initialValue: selected,
          viewOnly: false
        }
      }
    } as any);
  }

  viewData(item: any) {
    if (!item) return;
    const selected = Array.isArray(item) ? item[0] : item;
    if (!selected || !selected.id) return;

    this.router.navigate(['/fleet-maintenance/tyre-fleet-managment/gate-pass/form', selected.id], {
      queryParams: { viewOnly: 'true' },
      info: {
        returnUrl: this.router.url,
        initialValue: selected,
        viewOnly: true
      },
      state: {
        info: {
          returnUrl: this.router.url,
          initialValue: selected,
          viewOnly: true
        }
      }
    } as any);
  }
}
