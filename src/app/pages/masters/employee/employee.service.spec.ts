import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import {
  DEPARTMENT_ENDPOINTS,
  EMPLOYEE_ENDPOINTS,
  QUICK_CODE_ENDPOINTS,
  ROLE_ENDPOINTS,
} from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { EmployeeService } from './employee.service';

describe('EmployeeService', () => {
  let service: EmployeeService;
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
        EmployeeService,
        { provide: ApiClientService, useValue: mockApiClient },
      ],
    });

    service = TestBed.inject(EmployeeService);
  });

  it('should fetch employees list with pagination and search parameters', () => {
    mockApiClient.post.mockReturnValue(
      of({
        data: {
          data: [
            { id: 'emp-1', firstName: 'John', lastName: 'Doe', email: 'john@clsrc.com' },
          ],
          total: 1,
        },
      }),
    );

    let result: any;
    service.getEmployees({ page: 1, pageSize: 20, search: 'John' }).subscribe((res) => {
      result = res;
    });

    expect(mockApiClient.post).toHaveBeenCalledWith(
      EMPLOYEE_ENDPOINTS.GET_ALL,
      expect.objectContaining({
        page: 1,
        limit: 20,
        search: { name: 'John' },
        include: expect.objectContaining({
          department: expect.any(Object),
          role: expect.any(Object),
          designation: expect.any(Object),
        }),
      }),
    );
    expect(result.items.length).toBe(1);
    expect(result.items[0].firstName).toBe('John');
  });

  it('should fetch employee by ID with department, role, and designation relations', () => {
    mockApiClient.post.mockReturnValue(
      of({
        data: {
          data: {
            id: 'emp-1',
            firstName: 'John',
            lastName: 'Doe',
            department: { id: 'd-1', nameCode: 'HR' },
          },
        },
      }),
    );

    let result: any;
    service.getEmployeeById('emp-1').subscribe((res) => {
      result = res;
    });

    expect(mockApiClient.post).toHaveBeenCalledWith(
      `${EMPLOYEE_ENDPOINTS.GET_DETAIL}/emp-1`,
      expect.objectContaining({
        include: expect.objectContaining({
          department: expect.any(Object),
          role: expect.any(Object),
          designation: expect.any(Object),
        }),
      }),
    );
    expect(result.firstName).toBe('John');
  });

  it('should create employee via ADD endpoint', () => {
    mockApiClient.post.mockReturnValue(of({ status: 'success' }));

    const payload = {
      firstName: 'Jane',
      lastName: 'Smith',
      email: 'jane@clsrc.com',
      phoneNumber: '9876543210',
    };

    service.createEmployee(payload).subscribe();

    expect(mockApiClient.post).toHaveBeenCalledWith(EMPLOYEE_ENDPOINTS.ADD, payload);
  });

  it('should update employee via UPDATE endpoint', () => {
    mockApiClient.put.mockReturnValue(of({ status: 'success' }));

    const payload = {
      firstName: 'Jane',
      lastName: 'Smith Updated',
    };

    service.updateEmployee('emp-2', payload).subscribe();

    expect(mockApiClient.put).toHaveBeenCalledWith(
      `${EMPLOYEE_ENDPOINTS.UPDATE}/emp-2`,
      payload,
    );
  });

  it('should toggle employee active status via ACTIVE_INACTIVE_EMPLOYEE endpoint', () => {
    mockApiClient.put.mockReturnValue(of({ status: 'success', message: 'Employee updated' }));

    const payload = {
      isActive: false,
      reason: 'Temporary suspension',
      remark: 'Pending review',
    };

    let response: any;
    service.activeInactiveEmployee('emp-101', payload).subscribe((res) => {
      response = res;
    });

    expect(mockApiClient.put).toHaveBeenCalledWith(
      `${EMPLOYEE_ENDPOINTS.ACTIVE_INACTIVE_EMPLOYEE}/emp-101`,
      payload,
    );
    expect(response.status).toBe('success');
  });

  it('should not expose deleteEmployee method to prevent accidental deletion', () => {
    expect((service as any).deleteEmployee).toBeUndefined();
  });

  it('should fetch departments lookup options', () => {
    mockApiClient.post.mockReturnValue(
      of({
        data: {
          data: [
            { id: 'dept-1', nameCode: 'Logistics Operations', name: 'Logistics' },
          ],
        },
      }),
    );

    let result: any;
    service.getDepartments().subscribe((res) => {
      result = res;
    });

    expect(mockApiClient.post).toHaveBeenCalledWith(
      DEPARTMENT_ENDPOINTS.GET_ALL,
      expect.objectContaining({ page: 1, limit: 150 }),
    );
    expect(result.length).toBe(1);
    expect(result[0].name).toBe('Logistics Operations');
  });

  it('should fetch roles lookup options', () => {
    mockApiClient.post.mockReturnValue(
      of({
        data: {
          data: [
            { id: 'role-1', nameCode: 'Branch Manager', roleName: 'Branch Manager' },
          ],
        },
      }),
    );

    let result: any;
    service.getRoles().subscribe((res) => {
      result = res;
    });

    expect(mockApiClient.post).toHaveBeenCalledWith(
      ROLE_ENDPOINTS.GET_ALL,
      expect.objectContaining({ page: 1, limit: 150 }),
    );
    expect(result.length).toBe(1);
    expect(result[0].name).toBe('Branch Manager');
  });

  it('should fetch designations from quick codes', () => {
    mockApiClient.post.mockReturnValue(
      of({
        data: {
          data: [
            { id: 'des-1', codeValue: 'Senior Logistics Coordinator' },
          ],
        },
      }),
    );

    let result: any;
    service.getDesignations().subscribe((res) => {
      result = res;
    });

    expect(mockApiClient.post).toHaveBeenCalledWith(
      QUICK_CODE_ENDPOINTS.GET_ALL,
      expect.objectContaining({
        filters: { codeType: 'EMPDesignation' },
      }),
    );
    expect(result.length).toBe(1);
    expect(result[0].name).toBe('Senior Logistics Coordinator');
  });

  it('should cache department lookup calls across multiple invocations', () => {
    mockApiClient.post.mockReturnValue(
      of({
        data: {
          data: [{ id: 'dept-1', nameCode: 'Logistics' }],
        },
      }),
    );

    service.getDepartments().subscribe();
    service.getDepartments().subscribe();

    expect(mockApiClient.post).toHaveBeenCalledTimes(1);
  });
});
