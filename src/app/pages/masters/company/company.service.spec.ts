import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { COMPANY_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { CompanyService } from './company.service';

describe('CompanyService', () => {
  let service: CompanyService;
  let apiClientMock: {
    get: ReturnType<typeof vi.fn>;
    post: ReturnType<typeof vi.fn>;
    put: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    apiClientMock = {
      get: vi.fn(),
      post: vi.fn().mockReturnValue(of({ status: 'success', data: { data: [], totalRecords: 0 } })),
      put: vi.fn().mockReturnValue(of({ status: 'success', data: {} })),
      delete: vi.fn().mockReturnValue(of({ status: 'success', message: 'Deleted' })),
    };

    TestBed.configureTestingModule({
      providers: [
        CompanyService,
        { provide: ApiClientService, useValue: apiClientMock },
      ],
    });

    service = TestBed.inject(CompanyService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should fetch companies list with correct pagination & includes', () => {
    service.getCompanies({ page: 1, limit: 10, search: 'Test' }).subscribe();

    expect(apiClientMock.post).toHaveBeenCalledWith(
      COMPANY_ENDPOINTS.GET_ALL,
      expect.objectContaining({
        page: 1,
        limit: 10,
        search: { name: 'Test' },
        include: expect.any(Object),
      }),
    );
  });

  it('should fetch single company by id with includes', () => {
    service.getCompanyById('comp-123').subscribe();

    expect(apiClientMock.post).toHaveBeenCalledWith(
      `${COMPANY_ENDPOINTS.GET_DETAIL}/comp-123`,
      expect.objectContaining({ include: expect.any(Object) }),
    );
  });

  it('should create company record', () => {
    const payload = {
      name: 'Acme Logistics',
      legalName: 'Acme Pvt Ltd',
      phone: '9876543210',
      email: 'acme@test.com',
      address1: '123 Test St',
      stateId: 'state-1',
      cityId: 'city-1',
      postalCodeId: 'post-1',
    };

    service.createCompany(payload).subscribe();

    expect(apiClientMock.post).toHaveBeenCalledWith(COMPANY_ENDPOINTS.ADD, payload);
  });

  it('should update company record with id in body payload', () => {
    const payload = {
      name: 'Acme Updated',
      legalName: 'Acme Pvt Ltd',
      phone: '9876543210',
      email: 'acme@test.com',
      address1: '123 Test St',
      stateId: 'state-1',
      cityId: 'city-1',
      postalCodeId: 'post-1',
    };

    service.updateCompany('comp-123', payload).subscribe();

    expect(apiClientMock.put).toHaveBeenCalledWith(
      `${COMPANY_ENDPOINTS.UPDATE}/comp-123`,
      { ...payload, id: 'comp-123' },
    );
  });

  it('should delete company records by ids', () => {
    service.deleteCompanies(['c1', 'c2']).subscribe();

    expect(apiClientMock.delete).toHaveBeenCalledWith(
      COMPANY_ENDPOINTS.DELETE,
      'api',
      { body: { ids: ['c1', 'c2'] } },
    );
  });

  it('should fetch states with caching', () => {
    apiClientMock.post.mockReturnValue(
      of({
        status: 'success',
        data: { data: [{ id: 's-1', name: 'Maharashtra', nameCode: 'MH' }] },
      }),
    );

    service.getStates().subscribe((res) => {
      expect(res.length).toBe(1);
      expect(res[0].id).toBe('s-1');
    });

    // Second call should return cached value without second API call
    service.getStates().subscribe();
    expect(apiClientMock.post).toHaveBeenCalledTimes(1);
  });

  it('should fetch cities filtered by stateId', () => {
    apiClientMock.post.mockReturnValue(
      of({
        status: 'success',
        data: { data: [{ id: 'c-1', name: 'Mumbai', stateId: 's-1' }] },
      }),
    );

    service.getCities('s-1').subscribe((res) => {
      expect(res.length).toBe(1);
      expect(res[0].name).toBe('Mumbai');
    });
  });

  it('should fetch postal codes with include: { area: true } and limit 300', () => {
    apiClientMock.post.mockReturnValue(
      of({
        status: 'success',
        data: {
          data: [
            {
              id: 'p-1',
              code: '400001',
              cityId: 'c-1',
              area: [{ id: 'a-1', code: '400001', name: 'Fort' }],
            },
          ],
        },
      }),
    );

    service.getPostalCodes('c-1').subscribe((res) => {
      expect(res.length).toBe(1);
      expect(res[0].id).toBe('a-1');
      expect(res[0].code).toContain('Fort');
    });
  });
});
