import { Directive, ElementRef, inject, OnInit, OnDestroy } from '@angular/core';

@Directive({
  selector: '[appWheelScroll]',
  standalone: true,
  host: {
    'class': 'no-scrollbar',
    'style': 'overflow-x: auto; white-space: nowrap; scrollbar-width: none !important; -ms-overflow-style: none !important;'
  }
})
export class WheelScrollDirective implements OnInit, OnDestroy {
  private el = inject(ElementRef);
  private wheelListener = (event: WheelEvent) => {
    const target = this.el.nativeElement as HTMLElement;
    if (!target) return;

    // Check if content overflows horizontally
    if (target.scrollWidth > target.clientWidth + 1) {
      // Pick the primary delta direction
      const delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
      if (delta !== 0) {
        // Prevent default parent vertical scroll and scroll horizontally
        event.preventDefault();
        event.stopPropagation();
        target.scrollLeft += delta * 0.85;
      }
    }
  };

  ngOnInit(): void {
    const element = this.el.nativeElement as HTMLElement;
    if (element) {
      element.addEventListener('wheel', this.wheelListener, { passive: false });
    }
  }

  ngOnDestroy(): void {
    const element = this.el.nativeElement as HTMLElement;
    if (element) {
      element.removeEventListener('wheel', this.wheelListener);
    }
  }
}
