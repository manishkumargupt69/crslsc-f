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
  selector: '[appPlaceholder]',
  standalone: true
})
export class PlaceholderDirective {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly renderer = inject(Renderer2);
  private readonly translation = inject(TranslationService);

  readonly appPlaceholder = input.required<string>();
  readonly appPlaceholderDefault = input<string>('');
  readonly appPlaceholderParams = input<Record<string, string | number | boolean | null | undefined> | undefined>();

  constructor() {
    effect(() => {
      this.translation.languageCode();
      this.translation.language();
      const key = this.appPlaceholder();
      const fallback = this.appPlaceholderDefault() || undefined;
      const params = this.appPlaceholderParams();
      const text = this.translation.translate(key, fallback, params);
      this.renderer.setAttribute(this.host.nativeElement, 'placeholder', text);
    });
  }
}
