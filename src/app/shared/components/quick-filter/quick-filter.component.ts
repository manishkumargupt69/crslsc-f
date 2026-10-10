import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnChanges,
  SimpleChanges,
  ElementRef,
  ViewChild,
  AfterViewInit,
  OnDestroy,
  ChangeDetectorRef,
  HostListener,
  inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';

export interface QuickFilterOption {
  label: string;
  value: any;
}

@Component({
  selector: 'app-quick-filter',
  standalone: true,
  imports: [CommonModule, ButtonModule, TooltipModule],
  templateUrl: './quick-filter.component.html',
  styleUrl: './quick-filter.component.scss'
})
export class QuickFilterComponent implements OnChanges, AfterViewInit, OnDestroy {
  private cdr = inject(ChangeDetectorRef);
  private elRef = inject(ElementRef);

  @Input() options: QuickFilterOption[] = [];
  @Input() activeValue: any = null;
  @Output() filterChange = new EventEmitter<any>();

  @ViewChild('scrollContainer', { static: false }) scrollContainer?: ElementRef<HTMLDivElement>;

  selected: any = null;
  hasOverflow = false;
  showMoreDropdown = false;
  isHoveringEllipse = false;
  isHoveringDropdown = false;

  private resizeObserver?: ResizeObserver;
  private closeTimer: any;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['activeValue']) {
      this.selected = this.activeValue;
    }
    if (changes['options']) {
      setTimeout(() => this.checkScroll(), 50);
    }
  }

  ngAfterViewInit(): void {
    if (typeof ResizeObserver !== 'undefined' && this.scrollContainer?.nativeElement) {
      this.resizeObserver = new ResizeObserver(() => {
        this.checkScroll();
      });
      this.resizeObserver.observe(this.scrollContainer.nativeElement);
    }
    setTimeout(() => this.checkScroll(), 100);
  }

  checkScroll(): void {
    const el = this.scrollContainer?.nativeElement;
    if (!el) return;
    const overflow = el.scrollWidth > el.clientWidth + 2;
    if (this.hasOverflow !== overflow) {
      this.hasOverflow = overflow;
      this.cdr.markForCheck();
    }
  }

  onWheel(event: WheelEvent): void {
    if (event.deltaY !== 0 && this.scrollContainer?.nativeElement) {
      event.preventDefault();
      this.scrollContainer.nativeElement.scrollLeft += event.deltaY * 0.8;
      this.checkScroll();
    }
  }

  onEllipseHover(hovering: boolean): void {
    this.isHoveringEllipse = hovering;
    if (hovering) {
      if (this.closeTimer) clearTimeout(this.closeTimer);
      this.showMoreDropdown = true;
    } else {
      this.scheduleClose();
    }
  }

  onDropdownHover(hovering: boolean): void {
    this.isHoveringDropdown = hovering;
    if (hovering) {
      if (this.closeTimer) clearTimeout(this.closeTimer);
    } else {
      this.scheduleClose();
    }
  }

  private scheduleClose(): void {
    if (this.closeTimer) clearTimeout(this.closeTimer);
    this.closeTimer = setTimeout(() => {
      if (!this.isHoveringEllipse && !this.isHoveringDropdown) {
        this.showMoreDropdown = false;
        this.cdr.markForCheck();
      }
    }, 250);
  }

  toggleMoreDropdown(event: Event): void {
    event.stopPropagation();
    this.showMoreDropdown = !this.showMoreDropdown;
  }

  select(option: QuickFilterOption): void {
    // Clicking the already-active pill -> reset to "All"
    if (this.selected === option.value && option.value !== null) {
      this.selected = null;
      this.filterChange.emit(null);
      this.showMoreDropdown = false;
      return;
    }
    this.selected = option.value;
    this.filterChange.emit(option.value);
    this.showMoreDropdown = false;
  }

  selectFromDropdown(option: QuickFilterOption): void {
    this.select(option);
    this.scrollActiveIntoView();
  }

  scrollActiveIntoView(): void {
    setTimeout(() => {
      const el = this.scrollContainer?.nativeElement;
      if (!el) return;
      const activeEl = el.querySelector('.quick-filter-pill.active') as HTMLElement;
      if (activeEl) {
        activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }, 50);
  }

  isActive(option: QuickFilterOption): boolean {
    return this.selected === option.value;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (!this.elRef.nativeElement.contains(target)) {
      this.showMoreDropdown = false;
      this.cdr.markForCheck();
    }
  }

  ngOnDestroy(): void {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    if (this.closeTimer) {
      clearTimeout(this.closeTimer);
    }
  }
}