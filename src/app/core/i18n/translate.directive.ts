import {
  Directive,
  ElementRef,
  Renderer2,
  effect,
  inject,
  input,
} from '@angular/core';
import { TranslationParams, TranslationService } from './translation.service';

/**
 * Modern Angular 22 Signal-based translation directive.
 * Usage:
 *   <h1 [appTranslate]="'auth.signInTitle'"></h1>
 *   <span [appTranslate]="'errorMessages.required'" [appTranslateParams]="{ field: 'Name' }"></span>
 *   <p [appTranslate]="'common.fallbackKey'" appTranslateDefault="Custom Fallback"></p>
 */
@Directive({
  selector: '[appTranslate]',
  standalone: true,
})
export class TranslateDirective {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly renderer = inject(Renderer2);
  private readonly translation = inject(TranslationService);

  readonly appTranslate = input.required<string>();
  readonly appTranslateDefault = input<string>('');
  readonly appTranslateParams = input<TranslationParams | undefined>();

  constructor() {
    effect(() => {
      // Reactive tracking on translation dictionary and language changes
      this.translation.dictionary();
      this.translation.languageCode();

      const key = this.appTranslate();
      const fallback = this.appTranslateDefault() || undefined;
      const params = this.appTranslateParams();

      const text = this.translation.translate(key, fallback, params);
      this.renderer.setProperty(this.host.nativeElement, 'textContent', text);
    });
  }
}
