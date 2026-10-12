import { Pipe, PipeTransform, inject } from '@angular/core';
import { FormControl } from '@angular/forms';
import { TranslationService } from '@/core/i18n/translation.service';

@Pipe({
  name: 'formError',
  pure: false,
})
export class FormErrorPipe implements PipeTransform {
  private translation = inject(TranslationService);

  transform(control: FormControl | null, field: any): string | null {
    if (!control || !control.errors) {
      return null;
    }

    const errorKeys = Object.keys(control.errors); // Get all validation error keys
    if (errorKeys.length > 0) {
      const errorKey = control.errors['required'] ? 'required' : errorKeys[0]; // Prioritize required error

      // Default messages
      const defaultMessages: { [key: string]: string } = {
        required: 'This field is required',
        minlength: `The value must be at least ${control.errors?.['minlength']?.requiredLength} characters long`,
        maxlength: `The value must be at most ${control.errors?.['maxlength']?.requiredLength} characters long`,
        pattern: 'The value does not match the required pattern',
        email: 'The email address is invalid',
        nullValidator: 'This field cannot be null',
        requiredTrue: 'This field must be true',
        min: `The value must be at least ${control.errors?.['min']?.min}`,
        max: `The value must be at most ${control.errors?.['max']?.max}`,
        serverError: control.errors[errorKey], // Use the actual error message from API
        // Add more default messages as needed
      };

      // Return the message from the field's config.errorMessages or field.errorMessages or default message
      const rawMessage =
        field?.config?.errorMessages?.[errorKey] ||
        field?.errorMessages?.[errorKey] ||
        defaultMessages[errorKey] ||
        `Invalid value`;
      return this.translation.translate(rawMessage, rawMessage);
    }

    return null;
  }
} 