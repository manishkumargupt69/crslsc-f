import { Injectable, Pipe, PipeTransform } from '@angular/core';

/**
 * Formats a date value into a consistent TMS display format.
 *
 * Usage in templates:
 *   {{ value | tmsDate }}           → 04-Jul-26
 *   {{ value | tmsDate:'datetime' }} → 04-Jul-26 09:45 PM
 *
 * Injectable so it can also be used directly in components/services.
 */
@Injectable({ providedIn: 'root' })
@Pipe({
  name: 'tmsDate',
  standalone: true
})
export class TmsDatePipe implements PipeTransform {

  transform(value: any, format: 'date' | 'datetime' = 'date'): string {
    if (!value) return '';
    const date = new Date(value);
    if (isNaN(date.getTime())) return value;

    const day = date.getDate().toString().padStart(2, '0');
    const month = date.toLocaleString('en-US', { month: 'short' });
    const year = date.getFullYear().toString().slice(-2);

    if (format === 'datetime') {
      const rawHours = date.getHours();
      const ampm = rawHours >= 12 ? 'PM' : 'AM';
      const hours = ((rawHours % 12) || 12).toString().padStart(2, '0');
      const minutes = date.getMinutes().toString().padStart(2, '0');
      return `${day}-${month}-${year} ${hours}:${minutes} ${ampm}`;
    }

    return `${day}-${month}-${year}`;
  }
}
