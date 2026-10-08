import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { POSTALCODE_ENDPOINTS, USER_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;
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
        UsersService,
        { provide: ApiClientService, useValue: mockApiClient },
      ],
    });

    service = TestBed.inject(UsersService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should fetch users from USER_ENDPOINTS.GET_ALL', () => {
    mockApiClient.post.mockReturnValue(
      of({
        data: {
          data: [
            {
              id: 'usr-1',
              username: 'admin',
              fullName: 'Alex Taylor',
              email: 'admin@clsrc.com',
              isActive: true,
            },
          ],
          total: 1,
        },
      }),
    );

    let result: any;
    service.getUsers({ page: 1, pageSize: 10, filters: { employeeCode: 'EMP101' } }).subscribe((res) => {
      result = res;
    });

    expect(mockApiClient.post).toHaveBeenCalledWith(
      USER_ENDPOINTS.GET_ALL,
      expect.objectContaining({
        page: 1,
        limit: 10,
        filters: expect.objectContaining({ employeeCode: 'EMP101' }),
        include: expect.objectContaining({
          employee: { select: { id: true, employeeCode: true, nameCode: true, fullName: true } },
        }),
      }),
    );
    expect(result.items.length).toBe(1);
    expect(result.items[0].username).toBe('admin');
  });

  it('should map employeeCode from employee relation to root row item', () => {
    mockApiClient.post.mockReturnValue(
      of({
        data: {
          data: [
            {
              id: 'usr-2',
              username: 'satyam',
              employee: { id: 'emp-101', employeeCode: 'EMP-999' },
            },
          ],
          total: 1,
        },
      }),
    );

    let result: any;
    service.getUsers({ page: 1, pageSize: 10 }).subscribe((res) => {
      result = res;
    });

    expect(result.items[0].employeeCode).toBe('EMP-999');
    expect(result.items[0].employee.employeeCode).toBe('EMP-999');
  });

  it('should fetch user details via GET_DETAIL and map employeeCode', () => {
    mockApiClient.post.mockReturnValue(
      of({
        data: {
          id: 'usr-1',
          username: 'admin',
          employee: { id: 'emp-1', employeeCode: 'EMP-001' },
        },
      }),
    );

    let result: any;
    service.getUserById('usr-1').subscribe((res) => {
      result = res;
    });

    expect(mockApiClient.post).toHaveBeenCalledWith(
      `${USER_ENDPOINTS.GET_DETAIL}/usr-1`,
      expect.objectContaining({
        include: expect.objectContaining({
          employee: { select: { id: true, employeeCode: true, nameCode: true, fullName: true } },
        }),
      }),
    );
    expect(result.data.username).toBe('admin');
    expect(result.data.employeeCode).toBe('EMP-001');
  });

  it('should fetch companies via COMPANY_ENDPOINTS.GET_ALL with sorting and map options', () => {
    mockApiClient.post.mockReturnValue(
      of({
        data: {
          data: [
            { id: 'c1', nameCode: 'COMP1', name: 'Company One', companyCode: 'C01' },
          ],
        },
      }),
    );

    let result: any;
    service.getCompanies().subscribe((res) => {
      result = res;
    });

    expect(mockApiClient.post).toHaveBeenCalledWith(
      'company/search-company',
      expect.objectContaining({
        sortBy: 'nameCode',
        sortOrder: 'asc',
        filters: { isActive: true },
      }),
    );
    expect(result.length).toBe(1);
    expect(result[0].label).toBe('COMP1');
    expect(result[0].value).toBe('c1');
  });

  it('should fetch branches via LOCATION_ENDPOINTS.GET_ALL with company header and filter', () => {
    mockApiClient.post.mockReturnValue(
      of({
        data: {
          data: [
            { id: 'b1', nameCode: 'DEL01', branchName: 'Delhi Hub', branchCode: 'B01' },
          ],
        },
      }),
    );

    let result: any;
    service.getBranches('comp-1', 'DEL').subscribe((res) => {
      result = res;
    });

    expect(mockApiClient.post).toHaveBeenCalledWith(
      'location/search-location',
      expect.objectContaining({
        filters: { companyId: { equals: 'comp-1' }, nameCode: { contains: 'DEL' } },
        sortBy: 'nameCode',
        sortOrder: 'asc',
      }),
      'api',
      { headers: { company: 'comp-1' } },
    );
    expect(result.length).toBe(1);
    expect(result[0].branchName).toBe('Delhi Hub');
    expect(result[0].label).toBe('DEL01');
    expect(result[0].value).toBe('b1');
  });

  it('should fetch roles via ROLE_ENDPOINTS.GET_ALL with company header and filter', () => {
    mockApiClient.post.mockReturnValue(
      of({
        data: {
          data: [
            { id: 'r1', nameCode: 'ADMIN_ROLE', roleName: 'Administrator', roleCode: 'ADM' },
          ],
        },
      }),
    );

    let result: any;
    service.getRoles('comp-1', 'ADM').subscribe((res) => {
      result = res;
    });

    expect(mockApiClient.post).toHaveBeenCalledWith(
      'role/search-role',
      expect.objectContaining({
        filters: { isActive: true, companyId: { equals: 'comp-1' }, nameCode: { contains: 'ADM' } },
        sortBy: 'nameCode',
        sortOrder: 'asc',
      }),
      'api',
      { headers: { company: 'comp-1' } },
    );
    expect(result.length).toBe(1);
    expect(result[0].roleName).toBe('Administrator');
    expect(result[0].label).toBe('ADMIN_ROLE');
    expect(result[0].value).toBe('r1');
  });

  it('should fetch postal codes with area include and flatten areas', () => {
    mockApiClient.post.mockReturnValue(
      of({
        data: {
          data: [
            {
              id: 'pc-1',
              code: '110001',
              cityId: 'city-1',
              area: [
                { id: 'area-1', name: 'Connaught Place', code: '110001' },
                { id: 'area-2', name: 'Janpath', code: '110001' },
              ],
            },
          ],
        },
      }),
    );

    let result: any;
    service.getPostalCodes('city-1').subscribe((res) => {
      result = res;
    });

    expect(mockApiClient.post).toHaveBeenCalledWith(
      POSTALCODE_ENDPOINTS.GET_ALL,
      expect.objectContaining({
        filters: { cityId: 'city-1' },
        include: { area: true },
        limit: 300,
      }),
    );
    expect(result.length).toBe(2);
    expect(result[0]).toEqual({
      id: 'area-1',
      code: '110001',
      name: '110001 - Connaught Place',
      cityId: 'city-1',
    });
    expect(result[1]).toEqual({
      id: 'area-2',
      code: '110001',
      name: '110001 - Janpath',
      cityId: 'city-1',
    });
  });

  it('should create user via ADD endpoint', () => {
    mockApiClient.post.mockReturnValue(
      of({
        status: 'success',
        data: { id: 'usr-new', username: 'john.doe' },
      }),
    );

    let result: any;
    service
      .createUser({
        userType: 'EMPLOYEE',
        name: 'John Doe',
        userId: 'john.doe',
        email: 'john.doe@clsrc.com',
        mobile: '9811122334',
        departmentId: 'd1',
        stateId: 's1',
        cityId: 'c1',
        postalCodeId: 'p1',
        userCompany: [],
      })
      .subscribe((res) => {
        result = res;
      });

    expect(mockApiClient.post).toHaveBeenCalledWith(
      USER_ENDPOINTS.ADD,
      expect.objectContaining({ userId: 'john.doe' }),
    );
    expect(result.data.id).toBe('usr-new');
    expect(result.data.username).toBe('john.doe');
  });

  it('should update user via UPDATE endpoint', () => {
    mockApiClient.put.mockReturnValue(of({ status: 'success' }));

    let result: any;
    service.updateUser('usr-1', { name: 'Alex Updated' }).subscribe((res) => {
      result = res;
    });

    expect(mockApiClient.put).toHaveBeenCalledWith(
      `${USER_ENDPOINTS.UPDATE}/usr-1`,
      { name: 'Alex Updated' },
    );
    expect(result.status).toBe('success');
  });

  it('should delete user via DELETE endpoint', () => {
    mockApiClient.delete.mockReturnValue(of(true));

    let result: any;
    service.deleteUsers(['usr-3']).subscribe((success: any) => {
      result = success;
    });

    expect(mockApiClient.delete).toHaveBeenCalledWith(
      USER_ENDPOINTS.DELETE,
      'api',
      { body: ['usr-3'] },
    );
    expect(result).toBe(true);
  });

  it('should update user status via UPDATE_STATUS endpoint', () => {
    mockApiClient.put.mockReturnValue(of({ status: 'success' }));
    service.updateStatus('usr-1', { isActive: false, reason: 'Deactivated' }).subscribe();
    expect(mockApiClient.put).toHaveBeenCalledWith(
      `${USER_ENDPOINTS.UPDATE_STATUS}/usr-1`,
      { isActive: false, reason: 'Deactivated' },
    );
  });
});
