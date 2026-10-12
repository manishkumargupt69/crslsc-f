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
    const isDropdownPanel = target instanceof HTMLElement && target.closest('.lazy-dropdown-panel');

    if (!isInside && !isDropdownPanel) {
      this.clickOutside.emit();
    }
  }
}