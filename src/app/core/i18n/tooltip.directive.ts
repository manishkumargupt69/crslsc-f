import {
  Directive,
  ElementRef,
  Renderer2,
  effect,
  inject,
  input
} from '@angular/core';
import { Tooltip } from 'primeng/tooltip';
import { TranslationService } from './translation.service';

@Directive({
  selector: '[appTooltipTranslate]',
  standalone: true
})
export class TooltipTranslateDirective {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly renderer = inject(Renderer2);
  private readonly translation = inject(TranslationService);
  private readonly primeTooltip = inject(Tooltip, { optional: true });

  readonly appTooltipTranslate = input.required<string>();
  readonly appTooltipTranslateDefault = input<string>('');
  readonly appTooltipTranslateParams = input<Record<string, string | number | boolean | null | undefined> | undefined>();

  constructor() {
    effect(() => {
      this.translation.languageCode();
      this.translation.language();
      const key = this.appTooltipTranslate();
      const fallback = this.appTooltipTranslateDefault() || undefined;
      const params = this.appTooltipTranslateParams();
      const text = this.translation.translate(key, fallback, params);

      this.renderer.setAttribute(this.host.nativeElement, 'title', text);

      if (this.primeTooltip) {
        this.primeTooltip.content = text;
        this.primeTooltip.updateText();
      }
    });
  }
}
