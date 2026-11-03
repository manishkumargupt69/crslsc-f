import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { CalendarModule } from 'primeng/calendar';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { primeNgModules } from '@/importPrimeNg';
import { TranslationService } from '@/core/i18n/translation.service';

interface FailedDelivery {
  consignmentNumber: string;
  reason: string;
  status: string;
}

@Component({
  selector: 'app-failed-delivery',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    CalendarModule,
    ButtonModule,
    InputTextModule,
    primeNgModules
  ],
  templateUrl: './failed-delivery.component.html',
  styleUrls: ['./failed-delivery.component.scss']
})
export class FailedDeliveryComponent implements OnInit {
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  failedList: FailedDelivery[] = [];
  filteredList: FailedDelivery[] = [];
  dateFrom: Date | null = null;
  dateTo: Date | null = null;
  location: string = '';

  ngOnInit(): void {
    // Static data for demo
    this.failedList = [
      { consignmentNumber: 'CN001', reason: 'Address Not Found', status: 'Pending' },
      { consignmentNumber: 'CN002', reason: 'Customer Unavailable', status: 'Returned' },
      { consignmentNumber: 'CN003', reason: 'Damaged', status: 'Pending' },
      { consignmentNumber: 'CN004', reason: 'Refused by Consignee', status: 'Returned' }
    ];
    this.filteredList = [...this.failedList];
  }

  onSearch() {
    // Simple filter logic for demo
    this.filteredList = this.failedList.filter(row => {
      let match = true;
      if (this.location && !row.consignmentNumber.includes(this.location)) match = false;
      // Add more filter logic as needed
      return match;
    });
  }
}
