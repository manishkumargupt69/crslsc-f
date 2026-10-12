import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class MasterFormEventsService {
  formSubmit$ = new Subject<{ master: string; value: any; id?: string }>();
  formCancel$ = new Subject<{ master: string; value: any }>();
  formReset$ = new Subject<{ master: string }>();
}
