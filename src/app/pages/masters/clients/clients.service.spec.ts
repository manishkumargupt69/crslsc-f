import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { ClientService } from './clients.service';

describe('ClientService', () => {
  let service: ClientService;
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
        ClientService,
        { provide: ApiClientService, useValue: apiClientMock },
      ],
    });

    service = TestBed.inject(ClientService);
  });

  it('should fetch clients from API when endpoint is available', () => {
    apiClientMock.get.mockReturnValue(
      of({
        items: [
          {
            id: 'cl-1',
            clientCode: 'CLI-1',
            clientName: 'Test Client',
            email: 'test@clsrc.com',
            isActive: true,
          },
        ],
        totalRecords: 1,
      }),
    );

    let result: any;
    service.getClients().subscribe((res) => {
      result = res;
    });

    expect(result.items.length).toBe(1);
    expect(result.items[0].clientName).toBe('Test Client');
  });

  it('should provide fallback mock dataset when API errors', () => {
    apiClientMock.get.mockReturnValue(throwError(() => ({ status: 404 })));

    let result: any;
    service.getClients({ search: 'Acme' }).subscribe((res) => {
      result = res;
    });

    expect(result.items.length).toBeGreaterThan(0);
    expect(result.items[0].clientName).toContain('Acme');
  });

  it('should create a client and return item', () => {
    apiClientMock.post.mockReturnValue(throwError(() => ({ status: 500 })));

    let created: any;
    service
      .createClient({ clientCode: 'CLI-ABC', clientName: 'ABC Corp' })
      .subscribe((res) => {
        created = res;
      });

    expect(created.clientCode).toBe('CLI-ABC');
    expect(created.id).toBeDefined();
  });

  it('should update a client and return item', () => {
    apiClientMock.put.mockReturnValue(throwError(() => ({ status: 500 })));

    let updated: any;
    service
      .updateClient('cl-1', { clientName: 'Acme Renamed' })
      .subscribe((res) => {
        updated = res;
      });

    expect(updated.id).toBe('cl-1');
    expect(updated.clientName).toBe('Acme Renamed');
  });

  it('should delete a client and complete', () => {
    apiClientMock.delete.mockReturnValue(throwError(() => ({ status: 500 })));

    let done = false;
    service.deleteClient('cl-3').subscribe(() => {
      done = true;
    });

    expect(done).toBe(true);
  });
});
