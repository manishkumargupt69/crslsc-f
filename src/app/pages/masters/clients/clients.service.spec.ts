import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { CLIENT_ENDPOINTS } from '@/apiEndPoint';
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
    apiClientMock.post.mockReturnValue(
      of({
        data: {
          data: [
            {
              id: 'cl-1',
              clientCode: 'CLI-1',
              clientName: 'Test Client',
              email: 'test@clsrc.com',
              isActive: true,
            },
          ],
          total: 1,
        },
      }),
    );

    let result: any;
    service.getClients().subscribe((res) => {
      result = res;
    });

    expect(apiClientMock.post).toHaveBeenCalledWith(
      CLIENT_ENDPOINTS.GET_ALL,
      expect.objectContaining({
        page: 1,
        limit: 25,
        include: expect.any(Object),
      }),
    );
    expect(result.items.length).toBe(1);
    expect(result.items[0].clientName).toBe('Test Client');
  });

  it('should fetch client by id via GET_DETAIL', () => {
    apiClientMock.post.mockReturnValue(
      of({ data: { id: 'cl-1', clientName: 'Test Client' } }),
    );

    let result: any;
    service.getClientById('cl-1').subscribe((res) => {
      result = res;
    });

    expect(apiClientMock.post).toHaveBeenCalledWith(
      `${CLIENT_ENDPOINTS.GET_DETAIL}/cl-1`,
      expect.objectContaining({ include: expect.any(Object) }),
    );
    expect(result.clientName).toBe('Test Client');
  });

  it('should create a client via ADD endpoint', () => {
    apiClientMock.post.mockReturnValue(of({ status: 'success', data: { id: 'cl-new' } }));

    let created: any;
    service
      .createClient({ clientCode: 'CLI-ABC', clientName: 'ABC Corp' })
      .subscribe((res) => {
        created = res;
      });

    expect(apiClientMock.post).toHaveBeenCalledWith(CLIENT_ENDPOINTS.ADD, {
      clientCode: 'CLI-ABC',
      clientName: 'ABC Corp',
    });
    expect(created.data.id).toBe('cl-new');
  });

  it('should update a client via UPDATE endpoint', () => {
    apiClientMock.put.mockReturnValue(of({ status: 'success' }));

    let updated: any;
    service
      .updateClient('cl-1', { clientName: 'Acme Renamed' })
      .subscribe((res) => {
        updated = res;
      });

    expect(apiClientMock.put).toHaveBeenCalledWith(
      `${CLIENT_ENDPOINTS.UPDATE}/cl-1`,
      { clientName: 'Acme Renamed' },
    );
    expect(updated.status).toBe('success');
  });

  it('should delete a client and complete', () => {
    apiClientMock.delete.mockReturnValue(of({ status: 'success' }));

    let done = false;
    service.deleteClient('cl-3').subscribe(() => {
      done = true;
    });

    expect(apiClientMock.delete).toHaveBeenCalledWith(
      CLIENT_ENDPOINTS.DELETE,
      'api',
      { body: { ids: ['cl-3'] } },
    );
    expect(done).toBe(true);
  });

  it('should update client status', () => {
    apiClientMock.put.mockReturnValue(of({ status: 'success' }));
    service.updateStatus('cl-1', { isActive: false }).subscribe();
    expect(apiClientMock.put).toHaveBeenCalledWith(
      `${CLIENT_ENDPOINTS.STATUS}/cl-1`,
      { isActive: false },
    );
  });
});
