import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable, of } from 'rxjs';
import { environment } from 'src/environment/environment';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { FORMULA_MASTER_ENDPOINTS, QUICK_CODE_ENDPOINTS, UOM_ENDPOINTS } from '@/apiEndPoint';
import { FormulaMasterRecord, FormulaToken, Id } from './formula-master.models';

export type FormulaMasterCreateInput = Omit<FormulaMasterRecord, 'id' | 'createdAt' | 'updatedAt'>;
export type FormulaMasterUpdatePatch = Partial<Omit<FormulaMasterRecord, 'id' | 'createdAt'>>;

@Injectable({ providedIn: 'root' })
export class FormulaMasterService {
  private readonly http = inject(HttpClient);
  private readonly commonFunctionService = inject(CommonFunctionService);

  list(payload: any = {}): Observable<{ rows: FormulaMasterRecord[]; total: number }> {
    const endpoint = `${environment.baseUrls.api}${FORMULA_MASTER_ENDPOINTS.GET_ALL}`;
    const finalPayload = {
      page: 1,
      limit: 25,
      sortBy: 'createdAt',
      sortOrder: 'desc',
      ...payload
    };
    return this.http.post(endpoint, finalPayload).pipe(
      map((res: any) => ({
        rows: (res?.data?.data || []) as FormulaMasterRecord[],
        total: res?.data?.totalRecords ?? res?.data?.total ?? (res?.data?.data?.length || 0)
      }))
    );
  }

  getById(id: Id): Observable<FormulaMasterRecord | null> {
    const endpoint = `${environment.baseUrls.api}${FORMULA_MASTER_ENDPOINTS.GET_DETAIL}/${id}`;
    return this.http.post(endpoint, {}).pipe(map((res: any) => (res?.data?.data as FormulaMasterRecord) ?? null));
  }

  /**
   * Backend supports bulk-add for Formula Master.
   * Always posts an array payload (single add is wrapped into a 1-item array).
   */
  create(input: FormulaMasterCreateInput | FormulaMasterCreateInput[]): Observable<any> {
    const endpoint = `${environment.baseUrls.api}${FORMULA_MASTER_ENDPOINTS.ADD}`;
    const rows = (Array.isArray(input) ? input : [input]).map((row) => ({
      ...row,
      formulaText: this.toFormulaText((row.tokens ?? []) as FormulaToken[])
    }));
    return this.http.post(endpoint, rows);
  }

  update(id: Id, patch: FormulaMasterUpdatePatch): Observable<any> {
    const endpoint = `${environment.baseUrls.api}${FORMULA_MASTER_ENDPOINTS.UPDATE}/${id}`;
    const tokens = (patch as any)?.tokens as FormulaToken[] | undefined;
    return this.http.put(endpoint, {
      ...patch,
      ...(tokens ? { formulaText: this.toFormulaText(tokens) } : {})
    });
  }

  delete(ids: string[] | string): Observable<any> {
    const endpoint = `${environment.baseUrls.api}${FORMULA_MASTER_ENDPOINTS.DELETE}`;
    const idArray = Array.isArray(ids) ? ids : [ids];
    return this.http.request('delete', endpoint, { body: { ids: idArray } });
  }

  toFormulaText(tokens: FormulaToken[]): string {
    return tokens.map((t) => t.display).join(' ');
  }

  // Live backend search: Document Type (General Code with codeType = DocumentType)
  searchDocumentTypes(searchTerm: string): Observable<Array<{ value: string; label: string }>> {
    const endpoint = `${environment.baseUrls.api}${QUICK_CODE_ENDPOINTS.GET_ALL}`;
    return this.commonFunctionService
      .typeaheadDropdown(endpoint, searchTerm ?? '', 'codeValue', {
        filters: { codeType: 'DocumentType' },
        sortBy: 'codeValue',
        sortOrder: 'asc'
      })
      .pipe(
        map((res: any) =>
          (res?.data?.data || []).map((s: any) => ({
            value: s.id,
            label: s.codeValue
          }))
        )
      );
  }

  // Live backend search: Rate Basis (UOM where type.codeValue = Contract)
  searchRateBasis(searchTerm: string): Observable<Array<{ value: string; label: string }>> {
    const endpoint = `${environment.baseUrls.api}${UOM_ENDPOINTS.GET_ALL}`;
    const payload: any = {
      filters: { type: { codeValue: 'Contract' } },
      sortBy: 'options',
      sortOrder: 'asc'
    };
    if (searchTerm) payload.filters.options = { contains: searchTerm };
    return this.commonFunctionService.typeaheadDropdown(endpoint, searchTerm ?? '', 'options', payload).pipe(
      map((res: any) => {
        const rows: any[] = res?.data?.data || [];
        const options: string[] = rows.flatMap((item: any) => (item?.options || []) as string[]);
        const unique = Array.from(new Set<string>(options)).filter((v): v is string => !!v);
        return unique.map((opt) => ({ value: opt, label: opt }));
      })
    );
  }
}
