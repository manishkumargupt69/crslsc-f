import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { COUNTRY_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { GeoMastersService } from './geo-masters.service';

describe('GeoMastersService', () => {
  let service: GeoMastersService;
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
        GeoMastersService,
        { provide: ApiClientService, useValue: apiClientMock },
      ],
    });

    service = TestBed.inject(GeoMastersService);
  });

  it('should be created and return correct endpoints for country', () => {
    expect(service).toBeTruthy();
    const ep = service.getEndpoints('country');
    expect(ep).toEqual(COUNTRY_ENDPOINTS);
  });

  it('should search countries via POST to COUNTRY_ENDPOINTS.GET_ALL', () => {
    const mockResponse = { data: { data: [{ id: '1', code: 'IN', name: 'India' }], total: 1 } };
    apiClientMock.post.mockReturnValue(of(mockResponse));

    service.search('country', { page: 1, limit: 10, search: 'India' }).subscribe((res) => {
      expect(res).toEqual(mockResponse);
    });

    expect(apiClientMock.post).toHaveBeenCalledWith(
      COUNTRY_ENDPOINTS.GET_ALL,
      { page: 1, limit: 10, search: 'India' },
    );
  });

  it('should add country via POST to COUNTRY_ENDPOINTS.ADD', () => {
    const payload = { code: 'US', name: 'United States' };
    apiClientMock.post.mockReturnValue(of({ status: 'success', data: payload }));

    service.add('country', payload).subscribe((res) => {
      expect(res.data).toEqual(payload);
    });

    expect(apiClientMock.post).toHaveBeenCalledWith(COUNTRY_ENDPOINTS.ADD, payload);
  });

  it('should update country via PUT to COUNTRY_ENDPOINTS.UPDATE/:id', () => {
    const payload = { name: 'United States of America' };
    apiClientMock.put.mockReturnValue(of({ status: 'success', data: payload }));

    service.update('country', '1', payload).subscribe((res) => {
      expect(res.data).toEqual(payload);
    });

    expect(apiClientMock.put).toHaveBeenCalledWith(
      `${COUNTRY_ENDPOINTS.UPDATE}/1`,
      payload,
    );
  });

  it('should delete countries via DELETE with body ids payload', () => {
    apiClientMock.delete.mockReturnValue(of({ status: 'success' }));

    service.delete('country', ['1', '2']).subscribe((res) => {
      expect(res.status).toBe('success');
    });

    expect(apiClientMock.delete).toHaveBeenCalledWith(
      COUNTRY_ENDPOINTS.DELETE,
      'api',
      { body: { ids: ['1', '2'] } },
    );
  });
});
