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
  selector: '[appTitleTranslate]',
  standalone: true
})
export class TitleTranslateDirective {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly renderer = inject(Renderer2);
  private readonly translation = inject(TranslationService);

  readonly appTitleTranslate = input.required<string>();
  readonly appTitleTranslateDefault = input<string>('');
  readonly appTitleTranslateParams = input<Record<string, string | number | boolean | null | undefined> | undefined>();

  constructor() {
    effect(() => {
      this.translation.languageCode();
      this.translation.language();
      const key = this.appTitleTranslate();
      const fallback = this.appTitleTranslateDefault() || undefined;
      const params = this.appTitleTranslateParams();
      const text = this.translation.translate(key, fallback, params);
      this.renderer.setAttribute(this.host.nativeElement, 'title', text);
    });
  }
}
