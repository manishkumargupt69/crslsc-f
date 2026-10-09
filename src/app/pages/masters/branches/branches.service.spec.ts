import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { LOCATION_ENDPOINTS, LONGITUDE_LATITUDE_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { BranchService } from './branches.service';

describe('BranchService', () => {
  let service: BranchService;
  let mockApiClient: {
    get: ReturnType<typeof vi.fn>;
    post: ReturnType<typeof vi.fn>;
    put: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    mockApiClient = {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        BranchService,
        { provide: ApiClientService, useValue: mockApiClient },
      ],
    });

    service = TestBed.inject(BranchService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should fetch branches from LOCATION_ENDPOINTS.GET_ALL', () => {
    const mockApiResponse = {
      data: {
        data: [{ id: 'br-1', branchCode: 'BR-1', branchName: 'Branch 1', isActive: true }],
        total: 1,
      },
    };
    mockApiClient.post.mockReturnValue(of(mockApiResponse));

    let result: any;
    service.getBranches({ page: 1, pageSize: 10 }).subscribe((res) => {
      result = res;
    });

    expect(mockApiClient.post).toHaveBeenCalledWith(
      LOCATION_ENDPOINTS.GET_ALL,
      expect.objectContaining({ page: 1, limit: 10 }),
    );
    expect(result.items.length).toBe(1);
    expect(result.items[0].branchCode).toBe('BR-1');
  });

  it('should fetch branch details via GET_DETAIL', () => {
    mockApiClient.post.mockReturnValue(
      of({ data: { id: 'br-1', branchName: 'Delhi Central' } }),
    );

    let result: any;
    service.getBranchById('br-1').subscribe((res) => {
      result = res;
    });

    expect(mockApiClient.post).toHaveBeenCalledWith(
      `${LOCATION_ENDPOINTS.GET_DETAIL}/br-1`,
      expect.objectContaining({ include: expect.any(Object) }),
    );
    expect(result.data.branchName).toBe('Delhi Central');
  });

  it('should create branch via ADD endpoint', () => {
    mockApiClient.post.mockReturnValue(
      of({ status: 'success', data: { id: 'br-new', branchCode: 'BR-HYD-06' } }),
    );

    let result: any;
    service
      .createBranch({
        branchCode: 'BR-HYD-06',
        branchName: 'Hyderabad Logistics Center',
        branchTypes: [{ typeId: 'Hub' }],
        cityId: 'Hyderabad',
      } as any)
      .subscribe((res) => {
        result = res;
      });

    expect(mockApiClient.post).toHaveBeenCalledWith(
      LOCATION_ENDPOINTS.ADD,
      expect.objectContaining({ branchCode: 'BR-HYD-06' }),
    );
    expect(result.data.branchCode).toBe('BR-HYD-06');
  });

  it('should update branch via UPDATE endpoint', () => {
    mockApiClient.put.mockReturnValue(of({ status: 'success' }));

    let result: any;
    service.updateBranch('br-1', { id: 'br-1', branchName: 'Updated' }).subscribe((res) => {
      result = res;
    });

    expect(mockApiClient.put).toHaveBeenCalledWith(
      `${LOCATION_ENDPOINTS.UPDATE}/br-1`,
      { id: 'br-1', branchName: 'Updated' },
    );
    expect(result.status).toBe('success');
  });

  it('should delete branch via DELETE endpoint', () => {
    mockApiClient.delete.mockReturnValue(of(true));

    let result: any;
    service.deleteBranches(['br-1']).subscribe((success: any) => {
      result = success;
    });

    expect(mockApiClient.delete).toHaveBeenCalledWith(
      LOCATION_ENDPOINTS.DELETE,
      'api',
      { body: { ids: ['br-1'] } },
    );
    expect(result).toBe(true);
  });

  it('should lookup coordinates via LONGITUDE_LATITUDE_ENDPOINTS.LOCATION', () => {
    mockApiClient.post.mockReturnValue(of({ data: { latitude: 28.6139, longitude: 77.209 } }));

    let result: any;
    service.getLocationCoordinates('Connaught Place, New Delhi').subscribe((coords) => {
      result = coords;
    });

    expect(mockApiClient.post).toHaveBeenCalledWith(
      LONGITUDE_LATITUDE_ENDPOINTS.LOCATION,
      { address: 'Connaught Place, New Delhi' },
    );
    expect(result).toEqual({ latitude: 28.6139, longitude: 77.209 });
  });
});
