import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { USER_ENDPOINTS } from '@/apiEndPoint';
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
    service.getUsers({ page: 1, pageSize: 10 }).subscribe((res) => {
      result = res;
    });

    expect(mockApiClient.post).toHaveBeenCalledWith(
      USER_ENDPOINTS.GET_ALL,
      expect.objectContaining({ page: 1, limit: 10 }),
    );
    expect(result.items.length).toBe(1);
    expect(result.items[0].username).toBe('admin');
  });

  it('should fetch user details via GET_DETAIL', () => {
    mockApiClient.post.mockReturnValue(
      of({ data: { id: 'usr-1', username: 'admin' } }),
    );

    let result: any;
    service.getUserById('usr-1').subscribe((res) => {
      result = res;
    });

    expect(mockApiClient.post).toHaveBeenCalledWith(
      `${USER_ENDPOINTS.GET_DETAIL}/usr-1`,
      {},
    );
    expect(result.username).toBe('admin');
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
        username: 'john.doe',
        fullName: 'John Doe',
        email: 'john.doe@clsrc.com',
        role: 'Operations Specialist',
      })
      .subscribe((res) => {
        result = res;
      });

    expect(mockApiClient.post).toHaveBeenCalledWith(
      USER_ENDPOINTS.ADD,
      expect.objectContaining({ username: 'john.doe' }),
    );
    expect(result.data.id).toBe('usr-new');
    expect(result.data.username).toBe('john.doe');
  });

  it('should update user via UPDATE endpoint', () => {
    mockApiClient.put.mockReturnValue(of({ status: 'success' }));

    let result: any;
    service.updateUser('usr-1', { fullName: 'Alex Updated' }).subscribe((res) => {
      result = res;
    });

    expect(mockApiClient.put).toHaveBeenCalledWith(
      `${USER_ENDPOINTS.UPDATE}/usr-1`,
      { fullName: 'Alex Updated' },
    );
    expect(result.status).toBe('success');
  });

  it('should delete user via DELETE endpoint', () => {
    mockApiClient.delete.mockReturnValue(of(true));

    let result: any;
    service.deleteUser('usr-3').subscribe((success) => {
      result = success;
    });

    expect(mockApiClient.delete).toHaveBeenCalledWith(
      USER_ENDPOINTS.DELETE,
      'api',
      { body: { ids: ['usr-3'] } },
    );
    expect(result).toBe(true);
  });

  it('should update user status via UPDATE_STATUS endpoint', () => {
    mockApiClient.put.mockReturnValue(of({ status: 'success' }));
    service.updateStatus('usr-1', { isActive: false }).subscribe();
    expect(mockApiClient.put).toHaveBeenCalledWith(
      `${USER_ENDPOINTS.UPDATE_STATUS}/usr-1`,
      { isActive: false },
    );
  });
});
