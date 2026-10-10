import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import CryptoJS from 'crypto-js';
import { environment } from 'src/environment/environment';
import { BehaviorSubject, Observable, of, Subject } from 'rxjs';
import { debounceTime, switchMap, distinctUntilChanged } from 'rxjs/operators';
import { RoleManagementService } from './role-management.service';
import { HttpHeaders } from '@angular/common/http';

@Injectable({
  providedIn: 'root'
})
export class CommonFunctionService {
  readonly defaultProfileImage = '/images/default-image.png';
  /**
   * Checks if the given row clientId matches the current user's clientId.
   * Returns true if allowed to edit, false otherwise.
   */
  canEditByClientId(rowClientId: any): boolean {
    const userClientId = this.getCurrentUserClientId();
    if (userClientId === null || rowClientId === undefined) return false;
    return Number(rowClientId) === Number(userClientId);
  }
  /**
   * Returns the current user's clientId from sessionStorage or localStorage, or null if not found/invalid.
   */
  getCurrentUserClientId(): number | null {
    try {
      const userDataStr = sessionStorage.getItem('userData') || localStorage.getItem('userData');
      if (userDataStr) {
        const userData = JSON.parse(userDataStr);
        // Try all possible locations
        return (
          userData?.clientId
        );
      }
    } catch (e) {
      // Ignore parse errors, return null
    }
    return null;
  }


  //get selectedRole from local storage
  getSelectedRole(): any {
    try {
      const userDataStr = sessionStorage.getItem('selectedRole') || localStorage.getItem('selectedRole');
      if (userDataStr) {
        return JSON.parse(userDataStr);
      }
    } catch (e) {
      // Ignore parse errors, return null
    }
    return null;
  }

  // is current user client admin
  isCurrentUserClientAdmin(): boolean {
    const selectedRole = this.getSelectedRole();
    return selectedRole?.role === 'Client Admin';
  }

  isCurrentUserSuperAdmin(): boolean {
    const clientId = this.getCurrentUserClientId();
    return clientId === 1000; // Assuming 1000 is the clientId for Super Admin
  }


  isUserLoggedIn(): boolean {
    const loginInfoStr = localStorage.getItem('loginInfo');
    if (loginInfoStr) {
      try {
        const loginInfo = JSON.parse(loginInfoStr);
        return !!loginInfo?.token;
      } catch (e) {
        return false;
      }
    }
    return false;
  }


  //get current user id from sessionStorage or localStorage
  getCurrentUserId(): string | null {
    try {
      const userDataStr = sessionStorage.getItem('userData') || localStorage.getItem('userData');
      if (userDataStr) {
        const userData = JSON.parse(userDataStr);
        return userData?.id || null;
      }
    } catch (e) {
      return null;
    }
    return null;
  }

  constructor(private httpClient: HttpClient,) { }

  /**
   * Generic typeahead for dropdowns. Fetches filtered options from an endpoint as user types.
   * By default, for service dropdowns, filters on 'serviceName.codeValue'.
   * @param endpoint API endpoint URL (string)
   * @param searchTerm The search/filter string
   * @param optionLabel The field to filter on (default: 'serviceName.codeValue')
   * @param extraPayload Any extra payload to send (optional)
   * @returns Observable<any[]>
   */



  private buildQueryParams(payload: any): HttpParams {
    let params = new HttpParams();
    if (!payload) return params;
    Object.keys(payload).forEach(key => {
      const value = payload[key];

      if (value !== null && value !== undefined && value !== '') {
        params = params.set(key, value);
      }
    });
    return params;
  }


  typeaheadDropdown(endpoint: string, searchTerm: string, optionLabel: string = '', extraPayload: any = {}): any {
    if (searchTerm && searchTerm.length > 0 && searchTerm.length < 2) {
      return of([]); // Don't call API for single letter
    }
    let searchFilter = {};
    if (searchTerm && searchTerm.length >= 2 && optionLabel) {
      searchFilter = { [optionLabel]: { contains: searchTerm } };
    }
    const mergedFilters = { ...(extraPayload.filters || {}), ...searchFilter };
    const payload = { ...extraPayload, filters: mergedFilters };
    return this.httpClient.post(endpoint, payload);
  }

  searchDropdown(endpoint: string, payload: any = {}): any {
      return this.httpClient.post(endpoint, payload);
  }

  getApi(endpoint: string, payload: any = {}): any {
    let url = endpoint;
    if (payload?.id) {
      url = `${endpoint}/${payload.id}`;
      const { id, ...rest } = payload;
      payload = rest;
    }
    const params = this.buildQueryParams(payload);
    return this.httpClient.get(url, { params });
  }

  buildHeaders = (headerObj: any) => {
    let headers = new HttpHeaders();
    Object.keys(headerObj).forEach(key => {
      headers = headers.set(key, headerObj[key]);
    });
    return headers;
  };


  postApi(endpoint: string, payload: any = {}, headers?:any): any {
      if(headers){
        headers = this.buildHeaders(headers);
      }
      if(payload.id) endpoint=endpoint+'/'+payload.id;
      return this.httpClient.post(endpoint, payload, {headers});
  }

  putApi(endpoint: string, payload: any = {}): any {
      if(payload.id) endpoint=endpoint+'/'+payload.id;
      return this.httpClient.put(endpoint, payload);
  }

  /**
   * Debounced typeahead for dropdowns. Emits options after user stops typing for debounceMs.
   * @param endpoint API endpoint URL
   * @param optionLabel Field to filter on
   * @param extraPayload Any extra payload to send
   * @param debounceMs Debounce time in ms (default 300)
   * @returns (search$: Observable<string>) => Observable<any[]>
   */
  debouncedTypeaheadDropdown(endpoint: string, optionLabel: string = '', extraPayload: any = {}, debounceMs = 10000) {
    return (search$: Observable<string>) =>
      search$.pipe(
        debounceTime(debounceMs),
        distinctUntilChanged(),
        switchMap(searchTerm => {
          const searchFilter = searchTerm ? { [optionLabel]: { contains: searchTerm } } : {};
          const mergedFilters = { ...(extraPayload.filters || {}), ...searchFilter };
          const payload = { ...extraPayload, filters: mergedFilters };
          return this.httpClient.post(endpoint, payload);
        })
      );
  }
  regexForEmail: string = '[A-Za-z0-9._-]{1,}@[A-Za-z0-9.-]{2,}([.]{1}[A-Za-z0-9.-]{2,}|[.]{1}[A-Za-z0-9.-]{2,}[.]{1}[A-Za-z0-9.-]{2,})'
  private roleManagementService = inject(RoleManagementService);

  onFocusEvent(inputFieldId: string) {
    let focusElement: HTMLElement | null = document.getElementById(inputFieldId);
    if (focusElement) {
      const randomString = Math.random().toString(36).slice(-6);
      if (focusElement.getAttribute('type') !== 'password') {
        focusElement.setAttribute('name', randomString);
        focusElement.setAttribute('autocomplete', randomString);
      }
    }
  }
  getSecretKey(key1: string, value: string): any {
    const key = CryptoJS.enc.Utf8.parse(key1.padEnd(32, '0'));
    const iv = CryptoJS.lib.WordArray.random(16);
    const encrypted = CryptoJS.AES.encrypt(value, key, {
      iv,
      mode: CryptoJS.mode.CBC,
      padding: CryptoJS.pad.Pkcs7
    });

    const password = CryptoJS.enc.Base64.stringify(encrypted.ciphertext);
    const ivBase64 = CryptoJS.enc.Base64.stringify(iv);
    return { password, ivBase64 }
  }
  checkValidFile(event: any) {
    const uploads: any = [];
    var file = event.target.files[0];
    let getTypeS;
    var filereader = new FileReader();
    return new Promise<string>((resolve, reject) => {
      filereader.onload = (evt: any) => {
        if (evt.target.readyState === FileReader.DONE) {
          var uint = new Uint8Array(<ArrayBuffer>evt.target.result).subarray(
            0,
            4
          );
          let bytes: any = [];
          uint.forEach((byte) => {
            bytes.push(byte.toString(16));
          });
          let hexCode = '';
          const hex = bytes.join('').toUpperCase();
          hexCode = bytes.join('').toUpperCase();
          const fileHexType = this.getMimetype(hex);

          if (fileHexType.split('/') && file.name.split('.')?.length)
            uploads.push({
              filename: file.name,
              filetype: file.type ? file.type : 'Unknown/Extension missing',
              binaryFileType: fileHexType,
              hex: hex,
            });
          getTypeS = fileHexType;
          if (uploads?.length) {
            resolve(getTypeS);
          } else {
            reject('Unknown');
          }
        }
      };
      filereader.readAsArrayBuffer(file);
    }).catch(error => {
      return 'Unknown';
    });
  }

  getMimetype(signature: any) {
    switch (signature) {
      case '89504E47':
        return 'image/png';

      case '47494638':
        return 'image/gif';

      case '25504446':
      case 'ACED05':
        return 'application/pdf';

      case 'FFD8FFDB':
      case 'FFD8FFE0':
      case 'FFD8FFE1':
        return 'image/jpeg';

      case '5F69642C':
      case 'EFBBBF23':
      case 'EFBBBF44':
      case '4E474F20':
      case '22437573':
      case '546F6B65':
      case '2247616D':
      case 'A557365':
      case 'DA':
      case '504B34':
      case '70616765':
        return 'application/excel';

      case 'D0CF11E0':
        return 'application/document';

      case '00020':
      case '0001C':
        return 'video/mp4';

      // case '1A45DFA3':
      //   return 'video/x-matroska';

      // case '3026B275':
      //   return 'video/x-ms-wmv';

      default:
        return 'Unknown filetype';
    }
  }
  uploadToCloud(file: any, id: string) {
    return this.httpClient.put(`${environment.baseUrls.api}user/upload/${id}`, file);
  }
  getProfileImage(): string {
    // 1. Check for uploaded profile image
    const uploaded = localStorage?.getItem('ProfileImage');
    if (uploaded) {
      return uploaded;
    }

    return this.defaultProfileImage;
  }

  private profileImageSubject = new BehaviorSubject<string>(this.getInitialProfileImage());
  profileImage$ = this.profileImageSubject.asObservable();

  getInitialProfileImage(): string {
    // Your logic to get the initial image from localStorage
    const uploaded = localStorage.getItem('ProfileImage');
    if (uploaded) return uploaded;
    const loginData = localStorage.getItem('loginDataInfo');
    if (loginData) {
      try {
        const parsed = JSON.parse(loginData);
        if (parsed?.userData?.profile) return parsed.userData.profile;
      } catch { }
    }
    return this.defaultProfileImage;
  }

  updateProfileImage(url: string) {
    localStorage.setItem('ProfileImage', url);
    this.profileImageSubject.next(url);
  }

  clearProfileImage() {
    localStorage.removeItem('ProfileImage');
    this.profileImageSubject.next(this.defaultProfileImage);
  }

  profileUserData$ = new BehaviorSubject<any>(null);

  updateProfileUserData(userData: any) {
    this.profileUserData$.next(userData);
  }

  private authoritySubject = new BehaviorSubject<boolean>(false);
  authority$ = this.authoritySubject.asObservable();

  setAuthority(status: boolean) {
    this.authoritySubject.next(status);
  }
  setToolbarPermissions(moduleName: string, componentName: string) {
    const permissions = this.roleManagementService.getPermissionsForComponent(moduleName, componentName);
    const showView = permissions.includes('read');
    const showAdd = permissions.includes('write');
    const showEdit = permissions.includes('write');
    const showDelete = permissions.includes('delete');
    return { showView, showAdd, showEdit, showDelete };
  }

  /**
   * Validates that fromDate is not after toDate.
   * @param fromDate - The start date (string or Date)
   * @param toDate - The end date (string or Date)
   * @param errorMessage - Optional custom error message
   * @returns null if valid, or an error message string if invalid
   */
  validateDateRange(fromDate: string | Date, toDate: string | Date, errorMessage?: string): string | null {
    if (!fromDate || !toDate) return null;
    const from = fromDate instanceof Date ? fromDate : new Date(fromDate);
    const to = toDate instanceof Date ? toDate : new Date(toDate);
    if (isNaN(from.getTime()) || isNaN(to.getTime())) return null;
    if (from > to) {
      return errorMessage || 'From Date cannot be after To Date.';
    }
    return null;
  }
}
