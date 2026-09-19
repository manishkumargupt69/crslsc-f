import { inject, Pipe, PipeTransform } from '@angular/core';
import { TranslationParams, TranslationService } from './translation.service';

/**
 * Modern Angular 22 Signal-reactive translation pipe.
 * Useful for attribute bindings (e.g., [label]="'buttons.save' | appTranslate").
 * Pure: false allows it to track the translation dictionary signal reactively without manual change detection triggers.
 */
@Pipe({
  name: 'appTranslate',
  standalone: true,
  pure: false,
})
export class TranslatePipe implements PipeTransform {
  private readonly translation = inject(TranslationService);

  transform(key: string, fallback?: string, params?: TranslationParams): string {
    // Register signal dependency so template updates whenever language changes
    this.translation.dictionary();
    return this.translation.translate(key, fallback, params);
  }
}
