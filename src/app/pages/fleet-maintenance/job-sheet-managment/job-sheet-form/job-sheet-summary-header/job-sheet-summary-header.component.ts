import { Component, Input, Output, EventEmitter, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { primeNgModules } from '@/importPrimeNg';
import { TranslationService } from '@/core/i18n/translation.service';

@Component({
  selector: 'app-job-sheet-summary-header',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, primeNgModules],
  templateUrl: './job-sheet-summary-header.component.html',
  styleUrl: './job-sheet-summary-header.component.scss'
})
export class JobSheetSummaryHeaderComponent {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  @Input() jobSheetNumber: string = '-';
  @Input() jobSheetStatus: string = '-';
  @Input() location: string = '-';
  @Input() jobSheetType: string = '-';
  @Input() store: string = '-';
  @Input() vehicleNumber: string = '-';
  @Input() currentKm: number | string | null = null;
  @Input() kmRun: number | string | null = null;
  @Input() driverName: string = '-';
  @Input() tripSheetNumber: string = '-';
  @Input() tripSheetStatus: string = '-';
  @Input() supervisor: string = '-';
  @Input() tyreSupervisor: string = '-';
  @Input() canPrint = false;

  @Output() printJobSheet = new EventEmitter<void>();

  onPrintJobSheet(): void {
    this.printJobSheet.emit();
  }

  get formattedCurrentKm(): string {
    if (this.currentKm === null || this.currentKm === undefined || this.currentKm === '') {
      return '-';
    }
    const val = Number(this.currentKm);
    return isNaN(val) ? '-' : `${val.toLocaleString()} km`;
  }

  get formattedKmRun(): string {
    if (this.kmRun === null || this.kmRun === undefined || this.kmRun === '') {
      return '-';
    }
    const val = Number(this.kmRun);
    return isNaN(val) ? '-' : `${val.toLocaleString()} km`;
  }
}
