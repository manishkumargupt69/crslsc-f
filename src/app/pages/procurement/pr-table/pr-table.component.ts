import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { FormGroup, FormsModule, FormArray, Validators, FormControl, FormBuilder } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { environment } from 'src/environment/environment';
import { UtilityService } from 'src/app/layout/service/utility.service';
import { ProcurementService } from '../procurement.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { primeNgModules } from "@/importPrimeNg";
import {
  PR_ENDPOINTS
} from '@/apiEndPoint';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-pr-table',
  standalone: true,
  imports: [CommonModule, TableModule, primeNgModules, FormsModule],
  templateUrl: './pr-table.component.html',
  styleUrl: './pr-table.component.scss'
})
export class PrTableComponent implements OnInit {
  private utilityService = inject(UtilityService);
  private commonFunctionService = inject(CommonFunctionService);
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  tableData: any[] = [];
  searchForm!: FormGroup;
  itemGroupOptions: any[] = [];
  selectedRows: any[] = [];

  constructor(private router: Router, private fb: FormBuilder, private purchasingService: ProcurementService) {
    // Try to get navigation state data
    const nav = this.router.getCurrentNavigation();
    const state = nav?.extras?.state || (window.history.state && window.history.state) || {};
  }

  ngOnInit(): void {
    this.searchForm = this.fb.group({
      items: [''],
    });
    this.initializeOptions();
  }

  initializeOptions(): void {
    this.loadItemGroups();
  }

  onItemGroupFilter(event: any): void {
    this.loadItemGroups(event?.filter ?? '');
  }

  private loadItemGroups(searchTerm: string = ''): void {
    const endpoint = environment.baseUrls.api + PR_ENDPOINTS.GET_UNIQUE_ITEM_GROUP;
    const payload: any = {

    };
    if (searchTerm && searchTerm?.length < 2) {
      return;
    }
    if (searchTerm) {
      payload.filters = { itemGroup: { contains: searchTerm } };
    }
    if (payload.filter) {
      delete payload.filter;
    }
    this.commonFunctionService.getApi(endpoint, payload)
      .subscribe((response: any) => {
        this.itemGroupOptions = (response?.data || []).map((item: any) => ({
          label: item.nameCode,
          value: item.id,
          data: item
        }));
      }, (error: any) => {
        this.itemGroupOptions = [];
      });
  }

  onSearchPR() {
    const endpoint = environment.baseUrls.api + PR_ENDPOINTS.GET_APPROVED_PR;
    const payload: any = {
      items: this.searchForm.get('items')?.value ? [this.searchForm.get('items')?.value] : []
    };
    this.commonFunctionService.postApi(endpoint, payload)
      .subscribe((response: any) => {
        this.tableData = response?.data || [];
        this.tableData.forEach(row => {
          row.prNo = row.prNumbers?.join(', ') || '';
        });
      }, (error: any) => {
        this.tableData = [];
      });
  }

  private cleanObject(value: any): any {
    if (Array.isArray(value)) {
      const arr = value
        .map(v => this.cleanObject(v))
        .filter(v =>
          v !== undefined &&
          v !== null &&
          v !== '' &&
          !(Array.isArray(v) && v.length === 0) &&
          !(typeof v === 'object' && Object.keys(v).length === 0)
        );

      return arr.length ? arr : undefined;
    }
    if (typeof value === 'object' && value !== null) {
      const obj: any = {};

      for (const key in value) {
        const cleaned = this.cleanObject(value[key]);

        if (
          cleaned !== undefined &&
          cleaned !== null &&
          cleaned !== '' &&
          !(Array.isArray(cleaned) && cleaned.length === 0) &&
          !(typeof cleaned === 'object' && Object.keys(cleaned).length === 0)
        ) {
          obj[key] = cleaned;
        }
      }

      return Object.keys(obj).length ? obj : undefined;
    }
    return value;
  }



  onSubmit() {
    if (this.selectedRows.length === 0) {
      this.utilityService.showWarn(this.t('errorMessages.noRowsSelectedForRfq', 'No rows selected for RFQ conversion.'));
      return;
    } else {

      let row = this.selectedRows[0];
      let payload: any = {
        prIds: [...new Set(this.selectedRows.flatMap(item => item.prIds))],
        itemGroupId: row?.itemGroup?.id,
        departmentId: row?.departmentId,
        rfqItem: this.selectedRows.map(row => ({
          itemCode: row?.itemCode,
          itemSubGroupId: row?.itemSubGroup?.id,
          itemId: row?.item?.id,
          itemDescription: row?.item?.description,
          specifications: row?.specifications,
          uom: row?.uom,
          quantity: row.quantity,
          remarks: row?.remarks || ''
        }))
      };
      payload = this.cleanObject(payload);
      this.purchasingService.addRfq(payload).subscribe({
        next: () => {
          this.router.navigate(['/procurement/purchaserequisition']);
        }
      });
    }
  }

}
