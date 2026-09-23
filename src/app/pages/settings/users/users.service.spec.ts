import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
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

  it('should fetch users from API or fallback to mock data on error', () => {
    mockApiClient.get.mockReturnValue(
      of({
        items: [
          {
            id: 'usr-1',
            username: 'admin',
            fullName: 'Alex Taylor',
            email: 'admin@clsrc.com',
            isActive: true,
          },
        ],
        totalRecords: 1,
        page: 1,
        pageSize: 10,
      }),
    );

    let result: any;
    service.getUsers({ page: 1, pageSize: 10 }).subscribe((res) => {
      result = res;
    });

    expect(result.items.length).toBe(1);
    expect(result.items[0].username).toBe('admin');
  });

  it('should search users via mock fallback dataset', () => {
    mockApiClient.get.mockReturnValue(throwError(() => new Error('API offline')));

    let result: any;
    service.getUsers({ search: 'Priya' }).subscribe((res) => {
      result = res;
    });

    expect(result.items.length).toBeGreaterThan(0);
    expect(result.items[0].fullName).toContain('Priya');
  });

  it('should create user', () => {
    mockApiClient.post.mockReturnValue(throwError(() => new Error('API offline')));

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

    expect(result.id).toBeDefined();
    expect(result.username).toBe('john.doe');
  });

  it('should delete user', () => {
    mockApiClient.delete.mockReturnValue(of(true));

    let result: any;
    service.deleteUser('usr-3').subscribe((success) => {
      result = success;
    });

    expect(result).toBe(true);
  });
});
