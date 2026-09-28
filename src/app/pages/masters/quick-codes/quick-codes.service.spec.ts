import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { CODETYPE_ENDPOINTS, QUICK_CODE_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { QuickCodeListResponse } from './quick-codes.models';
import { QuickCodeService } from './quick-codes.service';

describe('QuickCodeService', () => {
  let service: QuickCodeService;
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
        QuickCodeService,
        { provide: ApiClientService, useValue: apiClientMock },
      ],
    });

    service = TestBed.inject(QuickCodeService);
  });

  it('should fetch quick codes from API when endpoint succeeds', () => {
    const apiResponse = {
      status: 'success',
      data: {
        data: [
          {
            id: 'qc-1',
            codeType: 'PAYMENT',
            codeValue: 'UPI',
            isActive: true,
            sortOrder: 1,
          },
        ],
        total: 1,
      },
    };
    apiClientMock.post.mockReturnValue(of(apiResponse));

    let result: QuickCodeListResponse | undefined;
    service.getQuickCodes({ search: 'UPI' }).subscribe((res) => {
      result = res;
    });

    expect(apiClientMock.post).toHaveBeenCalledWith(
      QUICK_CODE_ENDPOINTS.GET_ALL,
      expect.objectContaining({
        search: { name: 'UPI' },
        page: 1,
        limit: 25,
      }),
    );
    expect(result?.items.length).toBe(1);
    expect(result?.items[0].codeValue).toBe('UPI');
  });

  it('should create new quick code item via post', () => {
    const newRecord = {
      id: 'qc-new-1',
      codeType: 'CURRENCY',
      codeValue: 'USD',
      isActive: true,
    };
    apiClientMock.post.mockReturnValue(of({ status: 'success', data: newRecord }));

    let createdItem: any;
    service
      .createQuickCode({
        codeType: 'CURRENCY',
        codeValue: 'USD',
        isActive: true,
      })
      .subscribe((res) => {
        createdItem = res;
      });

    expect(apiClientMock.post).toHaveBeenCalledWith(QUICK_CODE_ENDPOINTS.ADD, {
      codeType: 'CURRENCY',
      codeValue: 'USD',
      isActive: true,
    });
    expect(createdItem.data.codeValue).toBe('USD');
  });

  it('should update existing quick code item via put', () => {
    apiClientMock.put.mockReturnValue(
      of({ status: 'success', data: { id: 'qc-1', description: 'Updated cash payment' } }),
    );

    let updatedItem: any;
    service
      .updateQuickCode('qc-1', {
        description: 'Updated cash payment',
      })
      .subscribe((res) => {
        updatedItem = res;
      });

    expect(apiClientMock.put).toHaveBeenCalledWith(
      `${QUICK_CODE_ENDPOINTS.UPDATE}/qc-1`,
      { description: 'Updated cash payment' },
    );
    expect(updatedItem.data.description).toBe('Updated cash payment');
  });

  it('should delete quick code item via delete', () => {
    apiClientMock.delete.mockReturnValue(of({ status: 'success' }));

    let completed = false;
    service.deleteQuickCode('qc-7').subscribe(() => {
      completed = true;
    });

    expect(apiClientMock.delete).toHaveBeenCalledWith(
      QUICK_CODE_ENDPOINTS.DELETE,
      'api',
      { body: { ids: ['qc-7'] } },
    );
    expect(completed).toBe(true);
  });

  it('should fetch code types via CODETYPE_ENDPOINTS.GET_ALL', () => {
    apiClientMock.post.mockReturnValue(of({ data: [{ codeType: 'PAYMENT_MODE' }] }));
    service.getCodeTypes().subscribe((res) => {
      expect(res.data[0].codeType).toBe('PAYMENT_MODE');
    });
    expect(apiClientMock.post).toHaveBeenCalledWith(CODETYPE_ENDPOINTS.GET_ALL, {
      page: 1,
      limit: 100,
    });
  });
});
