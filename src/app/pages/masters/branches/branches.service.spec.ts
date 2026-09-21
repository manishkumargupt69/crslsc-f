import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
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

  it('should fetch branches from API when successful', () => {
    const mockApiResponse = {
      items: [{ id: 'br-1', branchCode: 'BR-1', branchName: 'Branch 1', isActive: true }],
      totalRecords: 1,
      page: 1,
      pageSize: 10,
    };
    mockApiClient.get.mockReturnValue(of(mockApiResponse));

    let result: any;
    service.getBranches({ page: 1, pageSize: 10 }).subscribe((res) => {
      result = res;
    });

    expect(result.items.length).toBe(1);
    expect(result.items[0].branchCode).toBe('BR-1');
  });

  it('should fallback to mock data on API error and support search', () => {
    mockApiClient.get.mockReturnValue(throwError(() => new Error('API offline')));

    let result: any;
    service.getBranches({ search: 'Delhi' }).subscribe((res) => {
      result = res;
    });

    expect(result.items.length).toBeGreaterThan(0);
    expect(result.items[0].branchName).toContain('Delhi');
  });

  it('should create branch via API or fallback', () => {
    mockApiClient.post.mockReturnValue(throwError(() => new Error('API offline')));

    let result: any;
    service
      .createBranch({
        branchCode: 'BR-HYD-06',
        branchName: 'Hyderabad Logistics Center',
        branchType: 'Hub',
        city: 'Hyderabad',
      })
      .subscribe((res) => {
        result = res;
      });

    expect(result.id).toBeDefined();
    expect(result.branchCode).toBe('BR-HYD-06');
  });

  it('should delete branch', () => {
    mockApiClient.delete.mockReturnValue(of(true));

    let result: any;
    service.deleteBranch('br-1').subscribe((success) => {
      result = success;
    });

    expect(result).toBe(true);
  });
});
