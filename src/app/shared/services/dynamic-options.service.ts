import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { environment } from 'src/environment/environment';
import { CITY_ENDPOINTS, KILOMETER_ENDPOINTS, LONGITUDE_LATITUDE_ENDPOINTS } from '@/apiEndPoint';

@Injectable({
  providedIn: 'root'
})
export class DynamicOptionsService {
  private baseUrl = environment.baseUrls.api;

  constructor(private http: HttpClient) { }

  getOptions(fieldOptions: any, data?: any): Observable<any[]> {
    if (!fieldOptions) {
      return of([]);
    }
    // Preserve function properties before deep copy — JSON.stringify strips functions
    const responseTransformFn = fieldOptions.responseTransform;
    //deep copy to avoid mutating original config
    fieldOptions = JSON.parse(JSON.stringify(fieldOptions));
    if (responseTransformFn) {
      fieldOptions.responseTransform = responseTransformFn;
    }
    data = data ? JSON.parse(JSON.stringify(data)) : {};

    if (data?.field?.name && data?.rowData[data.field.name] && !responseTransformFn) {
      const key = fieldOptions.optionValue;
      const value = data.rowData[data.field.name];
      if (value && Array.isArray(value) && value.length > 0 || value && !Array.isArray(value)) {
        fieldOptions.payload = {
          ...fieldOptions.payload,
          filters: {
            [key]: Array.isArray(value) ? { in: value } : value,
            ...fieldOptions.payload?.filters
          }
        };
      }

    }

    // Handle static options
    if (fieldOptions.type === 'static') {
      return of(fieldOptions.data || []);
    }

    // Handle dynamic options from API
    if (fieldOptions.type === 'dynamic') {
      return this.fetchDynamicOptions(fieldOptions);
    }

    // Handle legacy options (direct array)
    if (Array.isArray(fieldOptions)) {
      return of(fieldOptions);
    }

    return of([]);
  }

  private prepareConfig(config: any): any {
    config.payload ??= {};
    const hasResponseTransform = !!config.responseTransform && typeof config.responseTransform === 'function';
    if (!config.payload.select && !config.payload.include) {
      config.payload.select = {
        [config.optionLabel || 'name']: true,
        [config.optionValue || 'id']: true
      };
    }
    if (!hasResponseTransform) {
      if (config.payload.sortBy == undefined) {
        config.payload.sortBy = config.optionLabel || '';
      }
      if (!config.payload.sortOrder) {
        config.payload.sortOrder = 'asc';
      }
    }
    return config;
  }

  private fetchDynamicOptions(fieldOptions: any): Observable<any[]> {
    fieldOptions = this.prepareConfig(fieldOptions);
    let { endpoint, payload = {}, responseTransform } = fieldOptions;
    if (!endpoint) {
      return of([]);
    }

    return this.http.post(`${this.baseUrl}${endpoint}`, payload ? payload : {})
      .pipe(
        map((response: any) => {
          if (responseTransform && typeof responseTransform === 'function') {
            return responseTransform(response);
          }
          const data = response?.data?.data || response?.data || response || [];
          return Array.isArray(data) ? data : [];
        }),
        catchError(error => {
          console.error('Error fetching dynamic options:', error);
          return of([]);
        })
      );
  }
  /**
   * Sets default status value to 'Created' for specific fields in add mode.
   * @param field - The field config object
   * @param options - The dropdown options array
   * @param isAddMode - Boolean indicating add mode
   */
  public setDefaultStatusOnAdd(field: any, options: any[], isAddMode: boolean) {
    if (!field || !options || !isAddMode) return;
    // Try multiple property names for 'Created' option
    const createdOption = options.find(opt =>
      opt.codeValue === 'Created' || opt.label === 'Created' || opt.name === 'Created' || opt.value === 'Created'
    );
    if (createdOption) {
      field.config = field.config || {};
      // Use id, value, or code as needed
      field.config.defaultValue = createdOption.id || createdOption.value || createdOption.code || 'Created';
    }
  }

  setNestedProperty(obj: any, path: string, value: any) {
    const keys = path.split('.');
    const lastKey = keys.pop()!;
    const nested = keys.reduce((current, key) => {
      if (!current[key]) {
        current[key] = {};
      }
      return current[key];
    }, obj);

    nested[lastKey] = value;
    return obj;
  }

  getDependentOptions(fieldOptions: any, filterValue: string, payloadKey: string, selectedChildValue?: any): Observable<any[]> {
    fieldOptions = this.prepareConfig(fieldOptions);
    if (!fieldOptions || !filterValue) return of([]);

    const { endpoint, responseTransform } = fieldOptions;
    if (!endpoint) return of([]);

    // Always merge the include payload for uom and preferredVendor
    let requestPayload: any = {};

    // If fieldOptions.payload exists, merge it
    if (fieldOptions.payload && typeof fieldOptions.payload === 'object') {
      requestPayload = {
        ...requestPayload,
        ...fieldOptions.payload
      };
    }
    if (filterValue) {
      requestPayload.filters = {
        ...requestPayload.filters
      };
    }
    if (payloadKey) {
      const isFlatFilter = fieldOptions.flatFilter === true || fieldOptions.parentField?.flatFilter === true;
      if (isFlatFilter) {
        requestPayload.filters = {
          ...requestPayload.filters,
          [payloadKey]: filterValue
        };
      } else if (payloadKey?.includes('.')) {
        this.setNestedProperty(requestPayload.filters, payloadKey, filterValue);
      } else {
        requestPayload.filters = {
          ...requestPayload.filters,
          [payloadKey]: { equals: filterValue }
        };
      }
    }
    // Include the currently-selected child value so the backend ensures that item is
    // returned alongside the parent-filtered results (edit-mode prefill).
    // Only applies when optionValue resolves to 'id'.
    const optionValueKey = fieldOptions.optionValue || 'id';
    if (selectedChildValue != null && selectedChildValue !== '' && optionValueKey === 'id') {
      if (fieldOptions.searchPayloadKey && fieldOptions.isSearchPayloadkeyArray) {
        // For array-relation fields (e.g. searchPayloadKey:'area.code', isSearchPayloadkeyArray:true)
        // replace the last path segment with 'id' and build the nested some-filter.
        // 'area.code' → replace last → 'area.id' → { area: { some: { id: selectedChildValue } } }
        const keyParts: string[] = fieldOptions.searchPayloadKey.split('.');
        keyParts[keyParts.length - 1] = 'id';
        
         const value = Array.isArray(selectedChildValue)
          ? { in: selectedChildValue }
          : selectedChildValue;

        const innerFilter = keyParts
          .slice(1)
          .reduceRight(
            (acc: any, key: string) => ({ [key]: acc }),
            value
          );

        const arrayFilter = { [keyParts[0]]: { some: innerFilter } };
        requestPayload.filters = { ...requestPayload.filters, ...arrayFilter };
      } else {
        // Standard flat id filter
        requestPayload.filters = { ...requestPayload.filters, id: selectedChildValue };
      }
    }
    return this.http.post(`${this.baseUrl}${endpoint}`, requestPayload).pipe(
      map((res: any) => {
        if (responseTransform && typeof responseTransform === 'function') {
          return responseTransform(res);
        }
        const data = res?.data?.data || res?.data || res || [];
        return Array.isArray(data) ? data : [];
      }),
      catchError(err => {
        console.error('API Error:', err);
        return of([]);
      })
    );
  }

  /**
   * NEW METHOD: Handle dependent options with dynamic endpoints
   * This method is separate from the existing getDependentOptions to avoid breaking existing functionality
   */
  getDependentOptionsWithDynamicEndpoints(fieldOptions: any, filterValue: string, payloadKey: string, parentFieldValue?: string, selectedChildValue?: any): Observable<any[]> {
    if (!fieldOptions || !filterValue) return of([]);

    // Check if this field has dynamic endpoints configuration
    if (fieldOptions.dynamicEndpoints && parentFieldValue) {
      // Validate dynamic endpoints configuration
      if (!this.isValidDynamicEndpointsConfig(fieldOptions.dynamicEndpoints)) {
        return this.getDependentOptions(fieldOptions, filterValue, payloadKey, selectedChildValue);
      }
      return this.fetchDynamicEndpointOptions(fieldOptions, filterValue, payloadKey, parentFieldValue);
    }

    // Fall back to regular dependent options logic if no dynamicEndpoints or parentFieldValue
    return this.getDependentOptions(fieldOptions, filterValue, payloadKey, selectedChildValue);
  }

  /**
   * Validate the structure of the dynamicEndpoints configuration
   */
  private isValidDynamicEndpointsConfig(dynamicEndpoints: any): boolean {
    if (!dynamicEndpoints || typeof dynamicEndpoints !== 'object') {
      return false;
    }

    // Check if at least one configuration has the required properties
    for (const [key, config] of Object.entries(dynamicEndpoints)) {
      if (config && typeof config === 'object' && (config as any).endpoint) {
        return true;
      }
    }

    return false;
  }

  /**
   * Private method to handle dynamic endpoint selection and API calls
   */
  private fetchDynamicEndpointOptions(
    fieldOptions: any,
    filterValue: string,
    payloadKey: string,
    parentFieldValue: string
  ): Observable<any[]> {
    const { dynamicEndpoints, endpoint: fallbackEndpoint } = fieldOptions;
    // Find the matching dynamic endpoint configuration (case-sensitive exact match)
    let dynamicConfig = dynamicEndpoints ? dynamicEndpoints[parentFieldValue] : undefined;

    if (!dynamicConfig && dynamicEndpoints) {
      // If no exact match, try case-insensitive match
      for (const [key, config] of Object.entries(dynamicEndpoints)) {
        if (key.toLowerCase() === parentFieldValue.toLowerCase()) {
          dynamicConfig = config;
          break;
        }
      }
    }

    if (dynamicConfig && dynamicConfig.endpoint) {
      // Use provided payload if exists, else build default payload
      const requestPayload = dynamicConfig.payload !== undefined && dynamicConfig.payload !== null
        ? dynamicConfig.payload
        : {
          filters: {
            [payloadKey]: { equals: filterValue }
          }
        };

      const responseTransform = dynamicConfig.responseTransform;

      return this.http.post(`${this.baseUrl}${dynamicConfig.endpoint}`, requestPayload).pipe(
        map((res: any) => {
          if (responseTransform && typeof responseTransform === 'function') {
            return responseTransform(res);
          }
          const data = res?.data?.data || res?.data || res || [];
          return Array.isArray(data) ? data : [];
        }),
        catchError(err => {
          console.error('Error fetching from dynamic endpoint:', dynamicConfig.endpoint, err);
          // Fallback if exists
          if (fallbackEndpoint) {
            return this.getDependentOptions(fieldOptions, filterValue, payloadKey);
          }
          return of([]);
        })
      );
    }

    // No matching dynamicConfig found — fallback to fallback endpoint if any
    if (fallbackEndpoint) {
      return this.getDependentOptions(fieldOptions, filterValue, payloadKey);
    }
    return of([]);
  }



  // Geo location by free-text location name
  getGeoFromLocationName(locationName: string): Observable<any> {
    if (!locationName) {
      return of(null);
    }

    const payload = { address: locationName };

    return this.http
      .post(`${this.baseUrl}${LONGITUDE_LATITUDE_ENDPOINTS.LOCATION}`, payload)
      .pipe(
        map((res: any) => res?.data),
        catchError(err => {
          return of(null);
        })
      );
  }
  getCities(stateId?: string): Observable<any[]> {
    return this.http.post<any>(`${this.baseUrl}${CITY_ENDPOINTS['GET_ALL']}`,
      stateId ? { filters: { stateId } } : {}
    ).pipe(
      map((res: any) => res?.data?.data || res?.data || res || []),
      catchError(err => {
        return of([]);
      })
    );
  }
  getKilometers(origins: string, destinations: string, mode: string = 'Road'): Observable<any> {
    if (!origins || !destinations) {
      return of(null);
    }

    const payload = {
      origins,
      destinations,
      mode
    };

    // Ensure no double slashes in the URL
    const url = `${this.baseUrl}/${KILOMETER_ENDPOINTS.GET_KILOMETERS}`.replace(/([^:]\/)\/+/g, '$1');

    return this.http
      .post(url, payload)
      .pipe(
        map((res: any) => res?.data),
        catchError(err => {
          console.error('Error in getKilometers:', err);
          return of(null);
        })
      );
  }
}  