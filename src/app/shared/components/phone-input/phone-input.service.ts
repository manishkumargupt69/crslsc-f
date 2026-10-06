import { inject, Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, map, shareReplay } from 'rxjs/operators';
import { GeoMastersService } from '../../../pages/masters/geo-masters.service';
import {
  CountryPhoneOption,
  createCountryPhoneOption,
  FALLBACK_INDIA_COUNTRY,
  formatCallingCode,
} from './phone-input.models';
import { WORLD_COUNTRY_LIST } from './world-countries.data';

/**
 * Service for caching and resolving country metadata for phone number inputs.
 * Adheres to AGENTS.md Rule 4 (Client-Side Lookup Caching, Request Deduplication with shareReplay(1)).
 */
@Injectable({
  providedIn: 'root',
})
export class PhoneInputService {
  private readonly geoMastersService = inject(GeoMastersService, { optional: true });

  private cachedCountries$?: Observable<CountryPhoneOption[]>;

  /**
   * Retrieves country records from Geo Master API enriched with world country catalog.
   * If network fails or service is unavailable, provides graceful fallback without crashing.
   */
  getCountries(): Observable<CountryPhoneOption[]> {
    if (this.cachedCountries$) {
      return this.cachedCountries$;
    }

    const worldOptions = WORLD_COUNTRY_LIST.map((c) =>
      createCountryPhoneOption({
        id: c.code,
        code: c.code,
        name: c.name,
        callingCode: c.callingCode,
        maxMobileLength: c.maxMobileLength,
      }),
    );

    const geoRequest$ = this.geoMastersService
      ? this.geoMastersService
          .searchCountries({ page: 1, limit: 1000 })
          .pipe(
            catchError((err) => {
              console.warn(
                '[PhoneInputService] Geo country search failed, using world country catalog:',
                err,
              );
              return of(null);
            }),
          )
      : of(null);

    this.cachedCountries$ = geoRequest$.pipe(
      map((res: any) => {
        if (!res) {
          return this.orderWithIndiaFirst(worldOptions);
        }

        const body = res?.data ?? res;
        const rawItems: any[] = Array.isArray(body?.data)
          ? body.data
          : Array.isArray(body?.items)
          ? body.items
          : Array.isArray(body?.list)
          ? body.list
          : Array.isArray(body?.rows)
          ? body.rows
          : Array.isArray(body)
          ? body
          : Array.isArray(res)
          ? res
          : [];

        if (!rawItems.length) {
          return this.orderWithIndiaFirst(worldOptions);
        }

        const merged: CountryPhoneOption[] = [];
        const seenCodes = new Set<string>();

        // 1. Process items from backend Geo Master to retain their database IDs
        for (const item of rawItems) {
          const code = String(
            item.code || item.isoCode || item.countryCode || '',
          )
            .trim()
            .toUpperCase();
          const name = String(
            item.name || item.countryName || item.nameCode || code || 'Unknown',
          ).trim();

          const matchedWorld = WORLD_COUNTRY_LIST.find(
            (w) =>
              (code && w.code.toUpperCase() === code) ||
              w.name.toLowerCase() === name.toLowerCase(),
          );

          const callingCode = formatCallingCode(
            item.callingCode ||
              item.phoneCode ||
              item.dialCode ||
              matchedWorld?.callingCode,
          );

          const maxMobileLength =
            typeof item.maxMobileLength === 'number' && item.maxMobileLength > 0
              ? item.maxMobileLength
              : typeof item.phoneLength === 'number' && item.phoneLength > 0
              ? item.phoneLength
              : matchedWorld?.maxMobileLength ??
                (code === 'IN' ? 10 : undefined);

          const effectiveCode = code || matchedWorld?.code || '';

          const option = createCountryPhoneOption({
            id: item.id ?? effectiveCode,
            code: effectiveCode,
            name,
            callingCode,
            maxMobileLength,
          });

          if (effectiveCode) {
            seenCodes.add(effectiveCode);
          }
          merged.push(option);
        }

        // 2. Add remaining world countries that are not yet seeded in backend Geo Master
        for (const world of worldOptions) {
          if (!seenCodes.has(world.code.toUpperCase())) {
            merged.push(world);
          }
        }

        return this.orderWithIndiaFirst(merged);
      }),
      shareReplay(1),
    );

    return this.cachedCountries$;
  }

  /**
   * Sorts the country options alphabetically with India at the top for priority access.
   */
  private orderWithIndiaFirst(countries: CountryPhoneOption[]): CountryPhoneOption[] {
    const list = [...countries];
    const indiaIndex = list.findIndex((c) => this.isIndia(c));

    let indiaOption: CountryPhoneOption;
    if (indiaIndex >= 0) {
      [indiaOption] = list.splice(indiaIndex, 1);
    } else {
      indiaOption = FALLBACK_INDIA_COUNTRY;
    }

    // Sort remaining countries alphabetically by name
    list.sort((a, b) => a.name.localeCompare(b.name));

    // Place India at the very top
    list.unshift(indiaOption);
    return list;
  }

  /**
   * Checks if a country record represents India.
   */
  isIndia(country?: CountryPhoneOption | null): boolean {
    if (!country) return false;
    const code = (country.code || '').toUpperCase();
    const name = (country.name || '').toLowerCase();
    const callingCode = (country.callingCode || '').replace(/\D/g, '');
    return code === 'IN' || name === 'india' || callingCode === '91';
  }

  /**
   * Resolves the India country option from a list of country options.
   */
  findIndia(countries: CountryPhoneOption[]): CountryPhoneOption | undefined {
    return (
      countries.find((c) => (c.code || '').toUpperCase() === 'IN') ||
      countries.find((c) => (c.name || '').toLowerCase() === 'india') ||
      countries.find((c) => (c.callingCode || '').replace(/\D/g, '') === '91')
    );
  }

  /**
   * Matches a country from the options list by ID, ISO code, name, or calling code.
   */
  findCountry(countries: CountryPhoneOption[], value: any): CountryPhoneOption | undefined {
    if (value === null || value === undefined || value === '') return undefined;
    const valStr = String(value).trim();
    const valLower = valStr.toLowerCase();

    // 1. Match by database ID
    const byId = countries.find((c) => String(c.id) === valStr);
    if (byId) return byId;

    // 2. Match by ISO code
    const byCode = countries.find((c) => (c.code || '').toLowerCase() === valLower);
    if (byCode) return byCode;

    // 3. Match by name
    const byName = countries.find((c) => (c.name || '').toLowerCase() === valLower);
    if (byName) return byName;

    // 4. Match by calling code
    const digits = valStr.replace(/\D/g, '');
    if (digits) {
      const byDial = countries.find((c) => (c.callingCode || '').replace(/\D/g, '') === digits);
      if (byDial) return byDial;
    }

    return undefined;
  }
}
