import { TranslationService } from '@/core/i18n/translation.service';
import {
  Component,
  Input,
  Output,
  EventEmitter,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { primeNgModules } from '@/importPrimeNg';
import type { StepItem, StepChangeEvent } from './stepper.interfaces';

/**
 * Reusable wizard stepper with an optional progress bar.
 *
 * Usage:
 * ```html
 * <app-stepper
 *   [steps]="steps"
 *   [currentStep]="currentStep"
 *   [showStepper]="true"
 *   [showProgressBar]="true"
 *   (stepChange)="onStepChange($event)">
 * </app-stepper>
 * ```
 *
 * The parent handles the `StepChangeEvent` and calls `event.proceed(true)` to
 * allow navigation or `event.proceed(false)` to abort.
 *
 * Import types for your feature:
 * ```ts
 * import type { StepItem, StepChangeEvent } from '@/shared/components/stepper/stepper.interfaces';
 * @SS {{ @Author }} SS (MERN-17)
 * 
 * ```
 */
@Component({
  selector: 'app-stepper',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, primeNgModules],
  providers: [],
  templateUrl: './stepper.component.html',
  styleUrl: './stepper.component.scss',
})

export class StepperComponent {
readonly translationService = inject(TranslationService);
readonly t = this.translationService.translate.bind(this.translationService);
  private cdr = inject(ChangeDetectorRef);

  /**
   * Array of steps to display. Any object with at least `{ label: string }`
   * is accepted — feature-specific step configs work without mapping.
   */
  @Input() steps: StepItem[] = [];

  /** 1-based index of the currently active step. */
  @Input() currentStep = 1;

  /** When `true` (default) the stepper cards row is rendered. */
  @Input() showStepper = true;

  /** When `true` (default) the progress bar is rendered below the step cards. */
  @Input() showProgressBar = true;

  /**
   * Emitted whenever the user clicks a step card.
   * Call `event.proceed(true)` inside the handler to move to the requested step,
   * or `event.proceed(false)` to keep the user on the current step.
   */
  @Output() stepChange = new EventEmitter<StepChangeEvent>();

  /** Numeric 0-100 value used by `<p-progressBar>`. */
  get progressValue(): number {
    if (this.steps.length <= 1) return 100;
    const raw = ((this.currentStep - 1) / (this.steps.length - 1)) * 100;
    return Math.round(raw);
  }

  onStepClick(requestedIndex: number): void {
    // requestedIndex is 1-based
    if (requestedIndex === this.currentStep) return;

    this.stepChange.emit({
      from: this.currentStep,
      to: requestedIndex,
      proceed: (ok: boolean) => {
        if (ok) {
          // The parent is responsible for updating [currentStep].
          // We just trigger change detection so the view reflects the new input.
          this.cdr.markForCheck();
        }
      },
    });
  }
}




