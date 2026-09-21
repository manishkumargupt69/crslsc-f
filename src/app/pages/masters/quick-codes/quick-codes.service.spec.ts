import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { MASTER_ENDPOINTS } from '@/apiEndPoint';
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
    const apiResponse: QuickCodeListResponse = {
      items: [
        {
          id: 'qc-1',
          codeType: 'PAYMENT',
          codeValue: 'UPI',
          isActive: true,
          sortOrder: 1,
        },
      ],
      totalRecords: 1,
    };
    apiClientMock.get.mockReturnValue(of(apiResponse));

    let result: QuickCodeListResponse | undefined;
    service.getQuickCodes({ search: 'UPI' }).subscribe((res) => {
      result = res;
    });

    expect(apiClientMock.get).toHaveBeenCalledWith(
      MASTER_ENDPOINTS.QUICK_CODES,
      'api',
      expect.objectContaining({
        params: { search: 'UPI' },
      }),
    );
    expect(result?.items.length).toBe(1);
    expect(result?.items[0].codeValue).toBe('UPI');
  });

  it('should fall back to local mock dataset when API returns error', () => {
    apiClientMock.get.mockReturnValue(
      throwError(() => ({ status: 404, message: 'Not found' })),
    );

    let result: QuickCodeListResponse | undefined;
    service.getQuickCodes({ search: 'PAYMENT_MODE' }).subscribe((res) => {
      result = res;
    });

    expect(result).toBeTruthy();
    expect(result?.items.length).toBeGreaterThan(0);
    expect(result?.items[0].codeType).toBe('PAYMENT_MODE');
  });

  it('should create new quick code item via post or fallback', () => {
    apiClientMock.post.mockReturnValue(
      throwError(() => ({ status: 500, message: 'Server down' })),
    );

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

    expect(createdItem).toBeTruthy();
    expect(createdItem.codeType).toBe('CURRENCY');
    expect(createdItem.codeValue).toBe('USD');
    expect(createdItem.id).toBeDefined();
  });

  it('should update existing quick code item via put or fallback', () => {
    apiClientMock.put.mockReturnValue(
      throwError(() => ({ status: 500, message: 'Server down' })),
    );

    let updatedItem: any;
    service
      .updateQuickCode('qc-1', {
        description: 'Updated cash payment',
      })
      .subscribe((res) => {
        updatedItem = res;
      });

    expect(updatedItem).toBeTruthy();
    expect(updatedItem.id).toBe('qc-1');
    expect(updatedItem.description).toBe('Updated cash payment');
  });

  it('should delete quick code item via delete or fallback', () => {
    apiClientMock.delete.mockReturnValue(
      throwError(() => ({ status: 500, message: 'Server down' })),
    );

    let completed = false;
    service.deleteQuickCode('qc-7').subscribe(() => {
      completed = true;
    });

    expect(completed).toBe(true);
  });
});
