import { Directive, HostListener, ElementRef, Renderer2, OnInit, Optional } from '@angular/core';
import { NgControl } from '@angular/forms';

@Directive({
  selector: 'input[type="number"]',
  standalone: true
})
export class PreventNegativeNumberDirective implements OnInit {
  constructor(
    private el: ElementRef,
    private renderer: Renderer2,
    @Optional() private ngControl: NgControl
  ) {}

  ngOnInit() {
    // Automatically set min="0" to prevent the HTML5 spinner from going negative
    if (!this.el.nativeElement.hasAttribute('min') || parseFloat(this.el.nativeElement.getAttribute('min')) < 0) {
      this.renderer.setAttribute(this.el.nativeElement, 'min', '0');
    }
  }

  @HostListener('keydown', ['$event'])
  onKeyDown(event: KeyboardEvent) {
    // Block negative signs and exponential notation characters
    const forbiddenKeys = ['-', 'e', 'E', '+'];
    const forbiddenCodes = ['Minus', 'NumpadSubtract'];
    if (forbiddenKeys.includes(event.key) || forbiddenCodes.includes(event.code)) {
      event.preventDefault();
    }
  }

  @HostListener('paste', ['$event'])
  onPaste(event: ClipboardEvent) {
    const pastedData = event.clipboardData?.getData('text');
    if (pastedData && (pastedData.includes('-') || pastedData.includes('e') || pastedData.includes('E'))) {
      event.preventDefault();
    }
  }

  @HostListener('input', ['$event'])
  onInput(event: Event) {
    const input = this.el.nativeElement as HTMLInputElement;
    if (input.value) {
      const val = parseFloat(input.value);
      if (val < 0) {
        const absVal = Math.abs(val);
        input.value = absVal.toString();
        if (this.ngControl && this.ngControl.control) {
          this.ngControl.control.setValue(absVal, { emitEvent: false });
        }
      }
    }
  }
}
