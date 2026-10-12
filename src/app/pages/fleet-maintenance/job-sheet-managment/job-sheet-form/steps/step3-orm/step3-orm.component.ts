import {
  Component, Input, Output, EventEmitter, ChangeDetectionStrategy, ChangeDetectorRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { primeNgModules } from '@/importPrimeNg';
import { TranslationService } from '@/core/i18n/translation.service';
import { inject } from '@angular/core';
import { FileUploadComponent } from '@/shared/components/file-upload/file-upload.component';
import { FleetMaintenanceService } from '../../../../fleet-maintenance.service';
import { UtilityService } from '@/layout/service/utility.service';

@Component({
  selector: 'app-step3-orm',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, primeNgModules, FileUploadComponent],
  templateUrl: './step3-orm.component.html'
})
export class Step3OrmComponent {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private fleetService = inject(FleetMaintenanceService);
  private utilityService = inject(UtilityService);
  private cdr = inject(ChangeDetectorRef);

  @Input() ormList: any[] = [];
  @Input() ormLoading = false;
  @Input() ormVerifyingIds = new Set<string>();
  @Input() isReadOnly = false;

  @Output() verifyOrm = new EventEmitter<any>();
  @Output() resyncOrm = new EventEmitter<void>();

  showDetailsModal = false;
  selectedOrm: any = null;

  readonly fileUploadConfig = {
    maxFileSize: 10,
    allowedFileTypes: ['.pdf', '.jpg', '.jpeg', '.png'],
    multipleFiles: true,
    showPreview: true,
    showDownload: true,
    showDelete: false,
    viewMode: 'both' as const,
    groupByDocumentType: true,
  };

  viewDetails(orm: any): void {
    const id = orm.ormId || orm.id;
    if (!id) return;
    
    this.selectedOrm = { ...orm, _loading: true };
    this.showDetailsModal = true;
    
    const DETAIL_PAYLOAD = {
      include: {
        attachments: true,
        parts: {
          select: {
            qty: true,
            lineNo: true,
            oldPartsReturnRequired: true,
            itemSubGroup: { select: { nameCode: true, id: true } },
            itemGroup: { select: { nameCode: true, id: true } },
            item: { select: { nameCode: true, id: true } }
          }
        }
      }
    };
    
    this.fleetService.getOrmDetail(id, DETAIL_PAYLOAD).subscribe({
      next: (res: any) => {
        const raw = res?.data?.data || res?.data || {};
        this.selectedOrm = { ...orm, ...raw, _loading: false };
        this.cdr.markForCheck();
      },
      error: () => {
        this.selectedOrm = { ...orm, _loading: false };
        this.utilityService.showError('Failed to load ORM details.');
        this.cdr.markForCheck();
      }
    });
  }

  closeDetails(): void {
    this.showDetailsModal = false;
    this.selectedOrm = null;
  }
}
