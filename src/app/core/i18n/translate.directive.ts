import {
  Directive,
  ElementRef,
  Renderer2,
  effect,
  inject,
  input
} from '@angular/core';
import { TranslationService } from './translation.service';

@Directive({
  selector: '[appTranslate]',
  standalone: true
})
export class TranslateDirective {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly renderer = inject(Renderer2);
  private readonly translation = inject(TranslationService);

  readonly appTranslate = input.required<string>();
  readonly appTranslateDefault = input<string>('');
  readonly appTranslateParams = input<Record<string, string | number | boolean | null | undefined> | undefined>();

  constructor() {
    effect(() => {
      this.translation.languageCode();
      this.translation.language();
      const key = this.appTranslate();
      const fallback = this.appTranslateDefault() || undefined;
      const params = this.appTranslateParams();
      const text = this.translation.translate(key, fallback, params);
      this.renderer.setProperty(this.host.nativeElement, 'textContent', text);
    });
  }
}
