import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'maskValue'
})
export class MaskValuePipe implements PipeTransform {
  transform(value: any, shouldMask: boolean, maskChar: string = '*', length: number = 6): any {
    if (!shouldMask) {
      return value;
    }
    return maskChar.repeat(length);
  }
}