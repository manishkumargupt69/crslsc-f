import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { DEPARTMENT_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { DepartmentsService } from './departments.service';

describe('DepartmentsService', () => {
  let service: DepartmentsService;
  let apiClientMock: {
    post: ReturnType<typeof vi.fn>;
    put: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    apiClientMock = {
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        DepartmentsService,
        { provide: ApiClientService, useValue: apiClientMock },
      ],
    });

    service = TestBed.inject(DepartmentsService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should fetch paginated departments and unwrap items & totalRecords', () => {
    const mockResponse = {
      data: {
        data: [
          { id: 'dept-1', name: 'Logistics', hodId: 'emp-1', hod: { id: 'emp-1', nameCode: 'EMP001' } },
        ],
        totalRecords: 1,
      },
    };
    apiClientMock.post.mockReturnValue(of(mockResponse));

    const payload = {
      page: 1,
      limit: 25,
      search: { name: 'Log' },
      sortBy: 'createdAt',
      sortOrder: 'desc',
      include: { hod: { select: { nameCode: true } } },
    };

    service.getDepartments(payload).subscribe((res) => {
      expect(res.data.length).toBe(1);
      expect(res.data[0].name).toBe('Logistics');
      expect(res.totalRecords).toBe(1);
    });

    expect(apiClientMock.post).toHaveBeenCalledWith(DEPARTMENT_ENDPOINTS.GET_ALL, payload);
  });

  it('should fetch department details by ID with HOD include', () => {
    const mockDept = {
      id: 'dept-1',
      name: 'Operations',
      description: 'Operations Department',
      hodId: 'emp-2',
      hod: { id: 'emp-2', nameCode: 'EMP002' },
    };
    apiClientMock.post.mockReturnValue(of({ data: { data: mockDept } }));

    service.getDepartmentById('dept-1').subscribe((res) => {
      expect(res.id).toBe('dept-1');
      expect(res.name).toBe('Operations');
      expect(res.hod?.nameCode).toBe('EMP002');
    });

    expect(apiClientMock.post).toHaveBeenCalledWith(
      `${DEPARTMENT_ENDPOINTS.GET_DETAIL}/dept-1`,
      expect.objectContaining({
        include: { hod: { select: { nameCode: true } } },
      }),
    );
  });

  it('should create department record', () => {
    apiClientMock.post.mockReturnValue(of({ status: 'success', data: { id: 'dept-new' } }));

    const newDept = { name: 'Finance', description: 'Finance Dept', hodId: 'emp-3' };
    service.createDepartment(newDept).subscribe((res) => {
      expect(res.status).toBe('success');
    });

    expect(apiClientMock.post).toHaveBeenCalledWith(DEPARTMENT_ENDPOINTS.ADD, newDept);
  });

  it('should update department record', () => {
    apiClientMock.put.mockReturnValue(of({ status: 'success' }));

    const updateData = { name: 'Finance & Accounts' };
    service.updateDepartment('dept-1', updateData).subscribe((res) => {
      expect(res.status).toBe('success');
    });

    expect(apiClientMock.put).toHaveBeenCalledWith(
      `${DEPARTMENT_ENDPOINTS.UPDATE}/dept-1`,
      updateData,
    );
  });

  it('should delete departments by IDs', () => {
    apiClientMock.delete.mockReturnValue(of({ status: 'success' }));

    service.deleteDepartments(['dept-1', 'dept-2']).subscribe((res) => {
      expect(res.status).toBe('success');
    });

    expect(apiClientMock.delete).toHaveBeenCalledWith(
      DEPARTMENT_ENDPOINTS.DELETE,
      'api',
      { body: { ids: ['dept-1', 'dept-2'] } },
    );
  });
});
