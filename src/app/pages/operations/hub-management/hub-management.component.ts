import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';
import { TranslationService } from '@/core/i18n/translation.service';

import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { DropdownModule } from 'primeng/dropdown';
import { CalendarModule } from 'primeng/calendar';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-hub-management',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    TableModule,
    DropdownModule,
    CalendarModule,
    ButtonModule,
    InputTextModule,
    RouterModule
  ],
  templateUrl: './hub-management.component.html',
  styleUrls: ['./hub-management.component.scss']
})
export class HubManagementComponent implements OnInit {
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  hubReceiptForm!: FormGroup;
  tripOptions = [
    { label: 'Trip 001', value: '001' },
    { label: 'Trip 002', value: '002' }
  ];
  scanInput: string = '';
  expectedConsignments = [
    {
      packageType: 'GHU',
      ghuOrCn: 'GHU123',
      packageNumber: 'PKG001',
      packageCount: 2,
      weight: 10,
      volume: 5,
      destination: 'NCR',
      missing: true
    },
    {
      packageType: 'CN',
      ghuOrCn: 'CN456',
      packageNumber: 'PKG002',
      packageCount: 1,
      weight: 7,
      volume: 3,
      destination: 'South Luzon'
    }
  ];
  selectedConsignments: any[] = [];
  scannedConsignments: any[] = [];

  constructor(private fb: FormBuilder) {}

  ngOnInit(): void {
    this.hubReceiptForm = this.fb.group({
      vehicleNumber: [''],
      tripNumber: [''],
      driverName: [''],
      dateTime: [new Date()],
      location: ['Current Hub']
    });
  }

  onScan() {
    // Simulate scanning: move first expected consignment to scanned
    if (this.expectedConsignments.length > 0) {
      const consignment = this.expectedConsignments.shift();
      this.scannedConsignments.push({ ...consignment, damaged: false });
      this.scanInput = '';
    }
  }

  onMarkDamage() {
    // Mark selected scanned consignments as damaged
    this.scannedConsignments.forEach(c => {
      if (this.selectedConsignments.includes(c)) {
        c.damaged = true;
      }
    });
  }

  onSelectAll() {
    this.selectedConsignments = [...this.expectedConsignments];
  }

  onMarkMissing() {
    // Mark all remaining expected consignments as missing
    this.expectedConsignments.forEach(c => c.missing = true);
    this.expectedConsignments = [];
  }

  onSubmit() {
    // Save logic here
    alert(this.t('common.hubReceiptSaved', 'Hub Receipt saved!'));
  }
}
