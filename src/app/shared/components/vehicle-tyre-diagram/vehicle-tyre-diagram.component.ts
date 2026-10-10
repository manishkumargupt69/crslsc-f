import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, TemplateRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DualAxleView, SteeringAxleView, StepneyColumn, TyreClickEvent } from './vehicle-tyre-diagram.types';

@Component({
  selector: 'app-vehicle-tyre-diagram',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './vehicle-tyre-diagram.component.html',
  styleUrl: './vehicle-tyre-diagram.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class VehicleTyreDiagramComponent {
  @Input() stepneyColumns: StepneyColumn[] = [];
  @Input() steeringAxles: SteeringAxleView[] = [];
  @Input() tractorDualAxles: DualAxleView[] = [];
  @Input() trailerDualAxles: DualAxleView[] = [];
  @Input() showPending: boolean = true;

  @Input() nodeStatusClassFn?: (tyre: any, positionCode: string, fallbackClass: string) => string;
  @Input() nodeLabelFn?: (tyre: any, positionCode: string, fallbackLabel: string) => string;
  @Input() isClickableFn?: (tyre: any, positionCode: string) => boolean;
  @Input() isPendingFn?: (tyre: any, positionCode: string) => boolean;

  @Input() tooltipTemplate?: TemplateRef<any>;
  @Input() hubContentTemplate?: TemplateRef<any>;

  @Output() tyreClick = new EventEmitter<TyreClickEvent>();

  getStatusClass(tyre: any, code: string, fallbackClass: string = ''): string {
    if (this.nodeStatusClassFn) {
      return this.nodeStatusClassFn(tyre, code, fallbackClass);
    }
    return fallbackClass;
  }

  getLabel(tyre: any, code: string, fallbackLabel: string): string {
    if (this.nodeLabelFn) {
      return this.nodeLabelFn(tyre, code, fallbackLabel);
    }
    return tyre?.tyreNumber || fallbackLabel;
  }

  isClickable(tyre: any, code: string): boolean {
    if (this.isClickableFn) {
      return this.isClickableFn(tyre, code);
    }
    return true;
  }

  isPending(tyre: any, code: string): boolean {
    if (this.isPendingFn) {
      return this.isPendingFn(tyre, code);
    }
    return false;
  }

  onNodeClick(tyre: any, code: string, label: string): void {
    this.tyreClick.emit({
      tyre,
      positionCode: code,
      positionLabel: label
    });
  }
}

