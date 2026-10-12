import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { TranslationService } from '@/core/i18n/translation.service';
import { BookingJobRow, BookingTask } from './non-transport-job-execution.models';

@Component({
  selector: 'app-default-job-execution',
  standalone: true,
  imports: [CommonModule, ButtonModule, DialogModule, TableModule, TooltipModule],
  templateUrl: './default-job-execution.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DefaultJobExecutionComponent {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);

  @Input() visible = false;
  @Input() selectedPlanningRow: BookingJobRow | null = null;
  @Input() isCompletingAction = false;
  @Input() startingTaskIds = new Set<string>();
  @Input() endingTaskIds = new Set<string>();
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() closed = new EventEmitter<void>();
  @Output() instructionRequested = new EventEmitter<BookingTask>();
  @Output() actionRequested = new EventEmitter<BookingTask>();
  @Output() startRequested = new EventEmitter<BookingTask>();
  @Output() endRequested = new EventEmitter<BookingTask>();

  close(): void {
    this.visible = false;
    this.visibleChange.emit(false);
    this.closed.emit();
  }

  printDialog(): void {
    window.print();
  }

  hasTasks(): boolean {
    return Array.isArray(this.selectedPlanningRow?.bookingTask) && this.selectedPlanningRow!.bookingTask!.length > 0;
  }

  isTaskStarted(task: BookingTask): boolean {
    if (task.started || this.isTaskEnded(task) || task.inputStartedAt || task.startedAt) {
      return true;
    }
    const status = (task.status || '').toLowerCase();
    return status === 'in progress' || status === 'in-progress' || status === 'started' || status === 'inprogress';
  }

  isTaskEnded(task: BookingTask): boolean {
    if (task.ended || task.inputCompletedAt || task.completedAt) {
      return true;
    }
    const status = (task.status || '').toLowerCase();
    return status === 'completed' || status === 'complete' || status === 'ended' || status === 'done';
  }

  isTaskStartLoading(task: BookingTask): boolean {
    return this.startingTaskIds.has(task.id);
  }

  isTaskEndLoading(task: BookingTask): boolean {
    return this.endingTaskIds.has(task.id);
  }
}
