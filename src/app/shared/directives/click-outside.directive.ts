import { Directive, ElementRef, EventEmitter, HostListener, Output } from '@angular/core';

@Directive({
  selector: '[clickOutside]',
  standalone: true
})
export class ClickOutsideDirective {

  @Output() clickOutside = new EventEmitter<void>();

  constructor(private elementRef: ElementRef) {}

  @HostListener('document:click', ['$event.target'])
  onClick(target: EventTarget | null): void {
    if (!(target instanceof Node)) {
      return;
    }

    const isInside = this.elementRef.nativeElement.contains(target);
    const el = target instanceof Element ? target : (target instanceof Node ? target.parentElement : null);
    const isDropdownPanel = el && (el.closest('.lazy-dropdown-panel') || el.closest('.lms-panel'));

    if (!isInside && !isDropdownPanel) {
      this.clickOutside.emit();
    }
  }
}