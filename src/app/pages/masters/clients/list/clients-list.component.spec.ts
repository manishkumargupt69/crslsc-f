import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { ClientsListComponent } from './clients-list.component';
import { ClientService } from '../clients.service';

describe('ClientsListComponent', () => {
  let fixture: ComponentFixture<ClientsListComponent>;
  let component: ClientsListComponent;
  let clientServiceMock: {
    getClients: ReturnType<typeof vi.fn>;
    deleteClient: ReturnType<typeof vi.fn>;
  };
  let routerMock: {
    navigate: ReturnType<typeof vi.fn>;
  };
  let confirmationServiceMock: {
    confirm: ReturnType<typeof vi.fn>;
  };
  let messageServiceMock: {
    add: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    clientServiceMock = {
      getClients: vi.fn().mockReturnValue(
        of({
          items: [
            {
              id: 'cl-1',
              clientCode: 'CLI-1',
              clientName: 'Alpha Corp',
              email: 'alpha@test.com',
              isActive: true,
            },
          ],
          totalRecords: 1,
          page: 1,
          pageSize: 10,
        }),
      ),
      deleteClient: vi.fn().mockReturnValue(of(undefined)),
    };
    routerMock = {
      navigate: vi.fn().mockResolvedValue(true),
    };
    confirmationServiceMock = {
      confirm: vi.fn(),
    };
    messageServiceMock = {
      add: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [ClientsListComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        SessionStore,
        TranslationService,
        { provide: ClientService, useValue: clientServiceMock },
        { provide: Router, useValue: routerMock },
        { provide: ConfirmationService, useValue: confirmationServiceMock },
        { provide: MessageService, useValue: messageServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ClientsListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize and load clients', () => {
    expect(component).toBeTruthy();
    expect(clientServiceMock.getClients).toHaveBeenCalled();
    expect(component.rowData().length).toBe(1);
    expect(component.totalRecords()).toBe(1);
  });

  it('should navigate to form on Add', () => {
    component.onAdd();
    expect(routerMock.navigate).toHaveBeenCalledWith(['/masters/clients/form'], {
      state: {
        mode: 'add',
        returnUrl: '/masters/clients',
        initialValue: null,
      },
    });
  });

  it('should navigate to form on Edit row action', () => {
    component.onRowActionClick({
      action: 'edit',
      data: { id: 'cl-1', clientName: 'Alpha Corp' },
    });
    expect(routerMock.navigate).toHaveBeenCalledWith(['/masters/clients/form'], {
      state: {
        mode: 'edit',
        returnUrl: '/masters/clients',
        initialValue: { id: 'cl-1', clientName: 'Alpha Corp' },
        id: 'cl-1',
      },
    });
  });
});
