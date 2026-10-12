import {
  Component, Input, ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { primeNgModules } from '@/importPrimeNg';
import { TranslationService } from '@/core/i18n/translation.service';
import { inject } from '@angular/core';

@Component({
  selector: 'app-step7-work-execution',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, primeNgModules],
  templateUrl: './step7-work-execution.component.html'
})
export class Step7WorkExecutionComponent {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  @Input() isReadOnly = false;
  @Input() selectedPreventiveMaintenances: any[] = [];
}
