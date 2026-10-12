import {
  Component, Input, ChangeDetectionStrategy, inject
} from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { primeNgModules } from '@/importPrimeNg';
import { TranslationService } from '@/core/i18n/translation.service';
import { FormGroup } from '@angular/forms';
import { SortableFilterTableComponent, SortableFilterColumn } from '@/shared/components/sortable-filter-table/sortable-filter-table.component';

@Component({
  selector: 'app-ext-js-step6-review',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, primeNgModules, SortableFilterTableComponent, DatePipe],
  templateUrl: './ext-js-step6-review.component.html',
})
export class ExtJsStep6ReviewComponent {
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  @Input() formGroup: FormGroup | null = null;
  @Input() isReadOnly = false;
  // New payload inputs
  @Input() selectedVendorOption: any = null;
  @Input() selectedVehicleOption: any = null;
  @Input() selectedServiceTypeOption: any = null;
  // Legacy (kept for safety)
  @Input() vehicleInfo: any = null;
  @Input() driverInfo: any = null;
  @Input() selectedTypeOption: any = null;
  @Input() selectedWorkshopOption: any = null;

  // ── Complaints table columns ──────────────────────────────────────────────
  readonly complaintsColumns: SortableFilterColumn[] = [
    { key: 'lineNo',       header: '#',                                                   sortable: false, filterable: false, minWidth: '3rem', align: 'center' },
    { key: 'complaint',    header: this.t('label.complaint', 'Complaint'),                 minWidth: '16rem' },
    { key: 'workGroup',    header: this.t('label.workGroup', 'Work Group'),                minWidth: '12rem' },
    { key: 'workItem',     header: this.t('label.workItem', 'Work Item'),                  minWidth: '12rem' },
    { key: 'actionRemarks',header: this.t('label.actionRemarks', 'Action / Remarks'),     minWidth: '12rem' },
  ];

  // ── Work List table columns ───────────────────────────────────────────────
  readonly workListColumns: SortableFilterColumn[] = [
    { key: 'lineNo',          header: '#',                                                         sortable: false, filterable: false, minWidth: '3.5rem', align: 'center' },
    { key: 'item_name',       header: this.t('label.workItem', 'Work Item / Description'),         minWidth: '15rem' },
    { key: 'laborCode',       header: this.t('label.laborCode', 'Labor Code'),                     minWidth: '8.5rem' },
    { key: 'billTo',          header: this.t('label.billTo', 'Bill To'),                           minWidth: '7rem',  align: 'center' },
    { key: 'hsn_sac',         header: this.t('label.hsnSacCode', 'HSN/SAC'),                       minWidth: '7rem',  align: 'center' },
    { key: 'quantity',        header: this.t('label.quantity', 'Qty'),                             minWidth: '5rem',  align: 'right' },
    { key: 'UOM_unit',        header: this.t('label.uom', 'UOM'),                                  minWidth: '5.5rem', align: 'center' },
    { key: 'price_per_unit',  header: this.t('label.unitRate', 'Rate'),                            minWidth: '7.5rem', align: 'right' },
    { key: 'taxableValue',    header: this.t('label.taxableAmount', 'Taxable Val'),                minWidth: '8rem',  align: 'right' },
    { key: 'totalLaborAmount',header: this.t('label.totalLaborAmount', 'Total Amt'),               minWidth: '8.5rem', align: 'right' },
  ];

  // ── Material Used table columns ───────────────────────────────────────────
  readonly materialColumns: SortableFilterColumn[] = [
    { key: 'lineNo',         header: '#',                                                   sortable: false, filterable: false, minWidth: '3.5rem', align: 'center' },
    { key: 'partNo',         header: this.t('label.partNo', 'Part No'),                     minWidth: '9rem' },
    { key: 'item',           header: this.t('label.item', 'Part Description'),              minWidth: '15rem' },
    { key: 'billTo',         header: this.t('label.billTo', 'Bill To'),                     minWidth: '7rem',  align: 'center' },
    { key: 'hsn_sac',        header: this.t('label.hsnSacCode', 'HSN/SAC'),                 minWidth: '7rem',  align: 'center' },
    { key: 'usedQty',        header: this.t('label.quantity', 'Qty'),                       minWidth: '5rem',  align: 'right' },
    { key: 'uom',            header: this.t('label.uom', 'UOM'),                            minWidth: '5.5rem', align: 'center' },
    { key: 'price_per_unit', header: this.t('label.unitRate', 'Rate'),                      minWidth: '7.5rem', align: 'right' },
    { key: 'taxableValue',   header: this.t('label.taxableAmount', 'Taxable Val'),          minWidth: '8rem',  align: 'right' },
    { key: 'gst_amount',     header: this.t('label.gstAmount', 'GST Amt'),                  minWidth: '7.5rem', align: 'right' },
    { key: 'amount',         header: this.t('label.totalPartsAmount', 'Total Amt'),         minWidth: '8.5rem', align: 'right' },
  ];

  // ── Computed data arrays from FormArrays ──────────────────────────────────
  get complaintsData(): any[] {
    const arr = this.formGroup?.get('step_complaints.complaints') as any;
    return (arr?.controls || []).map((ctrl: any, i: number) => ({
      lineNo:        i + 1,
      complaint:     ctrl.get('complaint')?.value || '—',
      workGroup:     ctrl.get('workGroupName')?.value || '—',
      workItem:      ctrl.get('workItemName')?.value || '—',
      actionRemarks: ctrl.get('actionRemarks')?.value || '—',
    }));
  }

  get workListData(): any[] {
    const arr = this.formGroup?.get('step_work_list.workItems') as any;
    return (arr?.controls || []).map((ctrl: any, i: number) => ({
      lineNo:           i + 1,
      item_name:        ctrl.get('item_name')?.value || ctrl.get('workItemName')?.value || '—',
      laborCode:        ctrl.get('laborCode')?.value || '—',
      billTo:           ctrl.get('billTo')?.value || 'PAID',
      hsn_sac:          ctrl.get('hsn_sac')?.value || '—',
      quantity:         ctrl.get('quantity')?.value ?? '—',
      UOM_unit:         ctrl.get('UOM_unit')?.value || 'Hours',
      price_per_unit:   ctrl.get('price_per_unit')?.value != null ? ctrl.get('price_per_unit')?.value : '—',
      taxableValue:     ctrl.get('taxableValue')?.value != null ? ctrl.get('taxableValue')?.value : '—',
      totalLaborAmount: ctrl.get('totalLaborAmount')?.value != null ? ctrl.get('totalLaborAmount')?.value : '—',
      remarks:          ctrl.get('remarks')?.value || '—',
    }));
  }

  get materialData(): any[] {
    const arr = this.formGroup?.get('step_material.materials') as any;
    return (arr?.controls || []).map((ctrl: any, i: number) => ({
      lineNo:         i + 1,
      partNo:         ctrl.get('partNo')?.value || '—',
      item:           ctrl.get('item_name')?.value || ctrl.get('itemName')?.value || '—',
      billTo:         ctrl.get('billTo')?.value || 'PAID',
      hsn_sac:        ctrl.get('hsn_sac')?.value || '—',
      usedQty:        ctrl.get('quantity')?.value ?? ctrl.get('usedQty')?.value ?? '—',
      uom:            ctrl.get('UOM_unit')?.value || ctrl.get('uom')?.value || 'Piece',
      price_per_unit: ctrl.get('price_per_unit')?.value != null ? ctrl.get('price_per_unit')?.value : '—',
      taxableValue:   ctrl.get('taxableValue')?.value != null ? ctrl.get('taxableValue')?.value : '—',
      gst_amount:     ctrl.get('gst_amount')?.value != null ? ctrl.get('gst_amount')?.value : '—',
      amount:         ctrl.get('totalPartsAmount')?.value ?? ctrl.get('amount')?.value ?? '—',
    }));
  }

  // ── Basic info helpers ────────────────────────────────────────────────────
  get basicInfo(): any {
    return this.formGroup?.get('basic_info')?.value || {};
  }

  get vehicleNumber(): string {
    return this.selectedVehicleOption?.label
      || this.vehicleInfo?.vehicleNumber
      || this.basicInfo.vehicle_registration_no
      || this.basicInfo.vehicleId || '—';
  }

  get vehicleModel(): string {
    return this.basicInfo.vehicle_model
      || this.vehicleInfo?.model || '—';
  }

  get workshopName(): string {
    return this.selectedVendorOption?.label
      || this.selectedWorkshopOption?.label
      || this.basicInfo.vendor_name
      || this.basicInfo.workshopVendorId || '—';
  }

  get jobSheetTypeName(): string {
    return this.selectedServiceTypeOption?.label
      || this.selectedTypeOption?.label
      || this.basicInfo.serviceType
      || this.basicInfo.typeId || '—';
  }
}
