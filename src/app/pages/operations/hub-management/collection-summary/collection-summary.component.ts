import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { CalendarModule } from 'primeng/calendar';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { primeNgModules } from '@/importPrimeNg';

interface SummaryItem {
  consignmentNumber: string;
  amount: number;
  status: string;
}

@Component({
  selector: 'app-collection-summary',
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
  templateUrl: './collection-summary.component.html',
  styleUrls: ['./collection-summary.component.scss']
})
export class CollectionSummaryComponent implements OnInit {
  summaryList: SummaryItem[] = [];
  dateFrom: Date | null = null;
  dateTo: Date | null = null;
  location: string = '';

  ngOnInit(): void {
    // Static data
    this.summaryList = [
      { consignmentNumber: 'CN4001', amount: 1000, status: 'Collected' },
      { consignmentNumber: 'CN4002', amount: 500, status: 'Pending' }
    ];
  }

  onSearch() {
    // Demo: just alert
    alert('Search performed!');
  }
}
