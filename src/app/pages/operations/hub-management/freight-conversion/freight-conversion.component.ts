import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { CalendarModule } from 'primeng/calendar';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { primeNgModules } from '@/importPrimeNg';
import { TranslationService } from '@/core/i18n/translation.service';

interface ConversionItem {
  cnNumber: string;
  from: string;
  to: string;
  status: string;
}

@Component({
  selector: 'app-freight-conversion',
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
  templateUrl: './freight-conversion.component.html',
  styleUrls: ['./freight-conversion.component.scss']
})
export class FreightConversionComponent implements OnInit {
  private translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  conversionList: ConversionItem[] = [];
  tripNumber: string = '';
  fromLocation: string = '';
  toLocation: string = '';
  vehicleNumber: string = '';
  mode: string = '';
  date: Date | null = null;

  ngOnInit(): void {
    // Static data
    this.conversionList = [
      { cnNumber: 'CN2001', from: 'OriginA', to: 'DestA', status: 'Converted' },
      { cnNumber: 'CN2002', from: 'OriginB', to: 'DestB', status: 'Pending' }
    ];
  }

  onConvert() {
    // Demo: just alert
    alert(this.t('freightConversion.alertDone', 'Freight conversion done!'));
  }
}
