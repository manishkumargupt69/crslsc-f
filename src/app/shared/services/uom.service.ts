import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from 'src/environment/environment';
import { QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';
import {
  UOM_WEIGHT_CONVERSION_TO_TON,
  UOM_VOLUME_CONVERSION_TO_CFT,
  UOM_DISTANCE_CONVERSION_TO_KM,
  GLOBAL_APP_CONSTANTS,
} from '../uom-constants';

@Injectable({ providedIn: 'root' })
export class UomService {
  constructor(private http: HttpClient) {}

  getUomOptions(): Observable<any> {
    return this.http.post(
      `${environment.baseUrls.api}${QUICK_CODE_ENDPOINTS.GET_ALL}`,
      {
        filters: { codeType: 'UOM' },
        sortBy: 'codeValue',
        sortOrder: 'asc'
      }
    );
  }

  private normalizeUomKey(uomKey: string | null | undefined): string {
    if (!uomKey) return '';
    return String(uomKey).trim().toUpperCase().replace(/[\s\-]/g, '_');
  }

  /**
   * Converts a given weight value to raw numeric Ton (Tonne).
   */
  getWeightInTon(val: any, fromUom?: string | null): number {
    if (val === null || val === undefined || val === '') return 0;
    const num = Number(val);
    if (!isFinite(num)) return 0;
    const key = this.normalizeUomKey(fromUom);
    const factor = UOM_WEIGHT_CONVERSION_TO_TON[key] ?? 0.001;
    return num * factor;
  }

  /**
   * Converts a given volume value to raw numeric CFT (Cubic Feet).
   */
  getVolumeInCft(val: any, fromUom?: string | null): number {
    if (val === null || val === undefined || val === '') return 0;
    const num = Number(val);
    if (!isFinite(num)) return 0;
    const key = this.normalizeUomKey(fromUom);
    const factor = UOM_VOLUME_CONVERSION_TO_CFT[key] ?? 0.0000353146667;
    return num * factor;
  }

  /**
   * Converts a given distance value to raw numeric Km.
   */
  getDistanceInKm(val: any, fromUom?: string | null): number {
    if (val === null || val === undefined || val === '') return 0;
    const num = Number(val);
    if (!isFinite(num)) return 0;
    const key = this.normalizeUomKey(fromUom);
    const factor = UOM_DISTANCE_CONVERSION_TO_KM[key] ?? 1;
    return num * factor;
  }

  /**
   * Converts a given weight value and unit to Ton (Tonne) string formatted.
   * @param val Weight numeric value
   * @param fromUom Input unit (KG, TON, MT, QTL, LBS, G, etc.)
   * @returns Formatted string with 'Ton' suffix (e.g. "0.1 Ton")
   */
  convertWeightToTon(val: any, fromUom?: string | null): string {
    const tonVal = this.getWeightInTon(val, fromUom);
    const formatted = parseFloat(tonVal.toFixed(3));
    return `${formatted} ${GLOBAL_APP_CONSTANTS.DEFAULT_WEIGHT_UNIT}`;
  }

  /**
   * Converts a given volume value and unit to CFT (Cubic Feet) string formatted.
   * @param val Volume numeric value
   * @param fromUom Input unit (CM3, CBM, CFT, IN3, etc.)
   * @returns Formatted string with 'CFT' suffix (e.g. "12.5 CFT")
   */
  convertVolumeToCft(val: any, fromUom?: string | null): string {
    const cftVal = this.getVolumeInCft(val, fromUom);
    const formatted = parseFloat(cftVal.toFixed(3));
    return `${formatted} ${GLOBAL_APP_CONSTANTS.DEFAULT_VOLUME_UNIT}`;
  }

  /**
   * Converts a given distance value and unit to Km (Kilometer) string formatted.
   * @param val Distance numeric value
   * @param fromUom Input unit (KM, M, MILE, etc.)
   * @returns Formatted string with 'Km' suffix (e.g. "150 Km")
   */
  convertDistanceToKm(val: any, fromUom?: string | null): string {
    const kmVal = this.getDistanceInKm(val, fromUom);
    const formatted = parseFloat(kmVal.toFixed(2));
    return `${formatted} ${GLOBAL_APP_CONSTANTS.DEFAULT_DISTANCE_UNIT}`;
  }
}

