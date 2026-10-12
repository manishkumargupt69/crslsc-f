import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { FcmConfig } from './fcm-config.model';
import fcmConfig from '../../../../public/config/fcm.json';

@Injectable({ providedIn: 'root' })
export class FcmConfigService {
  getConfig(): Observable<FcmConfig | null> {
    return of(fcmConfig as FcmConfig);
  }
}