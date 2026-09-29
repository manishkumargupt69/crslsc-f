import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { DOCUMENT_TYPE_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { GlobalMastersService } from './global-masters.service';

describe('GlobalMastersService', () => {
  let service: GlobalMastersService;
  let apiClientMock: {
    get: ReturnType<typeof vi.fn>;
    post: ReturnType<typeof vi.fn>;
    put: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    apiClientMock = {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        GlobalMastersService,
        { provide: ApiClientService, useValue: apiClientMock },
      ],
    });

    service = TestBed.inject(GlobalMastersService);
  });

  it('should be created and return correct endpoints for doc-type', () => {
    expect(service).toBeTruthy();
    const ep = service.getEndpoints('doc-type');
    expect(ep).toEqual(DOCUMENT_TYPE_ENDPOINTS);
  });

  it('should search doc-types via POST to DOCUMENT_TYPE_ENDPOINTS.GET_ALL', () => {
    const mockResponse = { data: { data: [{ id: '1', name: 'Invoice' }], total: 1 } };
    apiClientMock.post.mockReturnValue(of(mockResponse));

    service.search('doc-type', { page: 1, limit: 10, search: 'Invoice' }).subscribe((res) => {
      expect(res).toEqual(mockResponse);
    });

    expect(apiClientMock.post).toHaveBeenCalledWith(
      DOCUMENT_TYPE_ENDPOINTS.GET_ALL,
      { page: 1, limit: 10, search: 'Invoice' },
    );
  });

  it('should add record via POST to DOCUMENT_TYPE_ENDPOINTS.ADD', () => {
    const payload = { code: 'INV', name: 'Invoice' };
    apiClientMock.post.mockReturnValue(of({ status: 'success', data: payload }));

    service.add('doc-type', payload).subscribe((res) => {
      expect(res.data).toEqual(payload);
    });

    expect(apiClientMock.post).toHaveBeenCalledWith(DOCUMENT_TYPE_ENDPOINTS.ADD, payload);
  });

  it('should update record via PUT to DOCUMENT_TYPE_ENDPOINTS.UPDATE/:id', () => {
    const payload = { name: 'Updated Invoice' };
    apiClientMock.put.mockReturnValue(of({ status: 'success', data: payload }));

    service.update('doc-type', '1', payload).subscribe((res) => {
      expect(res.data).toEqual(payload);
    });

    expect(apiClientMock.put).toHaveBeenCalledWith(
      `${DOCUMENT_TYPE_ENDPOINTS.UPDATE}/1`,
      payload,
    );
  });

  it('should delete record via DELETE with body ids payload', () => {
    apiClientMock.delete.mockReturnValue(of({ status: 'success' }));

    service.delete('doc-type', ['1', '2']).subscribe((res) => {
      expect(res.status).toBe('success');
    });

    expect(apiClientMock.delete).toHaveBeenCalledWith(
      DOCUMENT_TYPE_ENDPOINTS.DELETE,
      'api',
      { body: { ids: ['1', '2'] } },
    );
  });
});
