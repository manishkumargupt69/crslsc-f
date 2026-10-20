import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { MainParameterService } from './main-parameter.service';
import { ApiClientService } from '@/core/api/api-client.service';
import { MAIN_PARAMETER_ENDPOINTS, QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';

describe('MainParameterService', () => {
  let service: MainParameterService;
  let apiClientSpy: jasmine.SpyObj<ApiClientService>;

  beforeEach(() => {
    apiClientSpy = jasmine.createSpyObj('ApiClientService', ['post', 'put', 'delete', 'get']);

    TestBed.configureTestingModule({
      providers: [
        MainParameterService,
        { provide: ApiClientService, useValue: apiClientSpy }
      ]
    });

    service = TestBed.inject(MainParameterService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should call getMainParameters with correct endpoint and payload', (done) => {
    const mockResponse = { data: { data: [], totalRecords: 0 } };
    apiClientSpy.post.and.returnValue(of(mockResponse));

    const payload = { page: 1, limit: 10, filters: { subParameter: 'Test' } };
    service.getMainParameters(payload).subscribe((res) => {
      expect(apiClientSpy.post).toHaveBeenCalledWith(MAIN_PARAMETER_ENDPOINTS.GET_ALL, payload);
      expect(res).toEqual(mockResponse);
      done();
    });
  });

  it('should call getMainParameterDetail with id and correct endpoint', (done) => {
    const mockResponse = { data: { data: { id: '123', parameterCode: 'PRM-001' } } };
    apiClientSpy.post.and.returnValue(of(mockResponse));

    service.getMainParameterDetail('123').subscribe((res) => {
      expect(apiClientSpy.post).toHaveBeenCalledWith(
        `${MAIN_PARAMETER_ENDPOINTS.GET_DETAIL}/123`,
        jasmine.objectContaining({
          include: jasmine.objectContaining({
            mainParameter: true,
            parameterType: true
          })
        })
      );
      expect(res).toEqual(mockResponse as any);
      done();
    });
  });

  it('should call getQuickCodesByIds with QUICK_CODE_ENDPOINTS.GET_ALL', (done) => {
    const mockResponse = { data: { data: [{ id: 'qc-1', codeValue: 'QC1' }] } };
    apiClientSpy.post.and.returnValue(of(mockResponse));

    const ids = ['qc-1', 'qc-2'];
    service.getQuickCodesByIds(ids).subscribe((res) => {
      expect(apiClientSpy.post).toHaveBeenCalledWith(QUICK_CODE_ENDPOINTS.GET_ALL, {
        filters: { id: { in: ids } },
        limit: ids.length
      });
      expect(res).toEqual(mockResponse);
      done();
    });
  });

  it('should call createMainParameter with ADD endpoint', (done) => {
    const mockResponse = { status: 'success', data: { id: 'new-id' } };
    apiClientSpy.post.and.returnValue(of(mockResponse));

    const payload = { subParameter: 'New Sub', mandatory: true };
    service.createMainParameter(payload).subscribe((res) => {
      expect(apiClientSpy.post).toHaveBeenCalledWith(MAIN_PARAMETER_ENDPOINTS.ADD, payload);
      expect(res).toEqual(mockResponse);
      done();
    });
  });

  it('should call updateMainParameter with UPDATE endpoint', (done) => {
    const mockResponse = { status: 'success' };
    apiClientSpy.put.and.returnValue(of(mockResponse));

    const payload = { subParameter: 'Updated Sub' };
    service.updateMainParameter('456', payload).subscribe((res) => {
      expect(apiClientSpy.put).toHaveBeenCalledWith(`${MAIN_PARAMETER_ENDPOINTS.UPDATE}/456`, payload);
      expect(res).toEqual(mockResponse);
      done();
    });
  });

  it('should call deleteMainParameters with DELETE endpoint and body ids', (done) => {
    const mockResponse = { status: 'success' };
    apiClientSpy.delete.and.returnValue(of(mockResponse));

    const ids = ['id1', 'id2'];
    service.deleteMainParameters(ids).subscribe((res) => {
      expect(apiClientSpy.delete).toHaveBeenCalledWith(MAIN_PARAMETER_ENDPOINTS.DELETE, 'api', {
        body: { ids }
      });
      expect(res).toEqual(mockResponse);
      done();
    });
  });
});
