import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import { RoleMenuMappingService } from '@pages/masters/role-menu-mapping';
import { ClientsListComponent } from './clients-list.component';
import { ClientService } from '../clients.service';

describe('ClientsListComponent', () => {
  let fixture: ComponentFixture<ClientsListComponent>;
  let component: ClientsListComponent;
  let clientServiceMock: {
    getClients: ReturnType<typeof vi.fn>;
    deleteClient: ReturnType<typeof vi.fn>;
  };
  let roleMenuMappingServiceMock: {
    saveRoleComponentMap: ReturnType<typeof vi.fn>;
    getRoles: ReturnType<typeof vi.fn>;
    getRoleComponentMap: ReturnType<typeof vi.fn>;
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
    roleMenuMappingServiceMock = {
      saveRoleComponentMap: vi.fn().mockReturnValue(of({ status: 'success', message: 'Saved successfully' })),
      getRoles: vi.fn().mockReturnValue(of({ data: [] })),
      getRoleComponentMap: vi.fn().mockReturnValue(of([])),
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
        { provide: RoleMenuMappingService, useValue: roleMenuMappingServiceMock },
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
    expect(routerMock.navigate).toHaveBeenCalledWith([ROUTE_ENDPOINTS.MASTERS.GLOBAL.CLIENTS.FORM], {
      state: {
        info: {
          master: 'client',
          initialValue: {},
          returnUrl: ROUTE_ENDPOINTS.MASTERS.GLOBAL.CLIENTS.LIST,
        },
      },
    });
  });

  it('should navigate to form on Edit row action', () => {
    component.onRowActionClick({
      action: 'edit',
      data: { id: 'cl-1', clientName: 'Alpha Corp' },
    });
    expect(routerMock.navigate).toHaveBeenCalledWith([ROUTE_ENDPOINTS.MASTERS.GLOBAL.CLIENTS.FORM, 'cl-1'], {
      state: {
        info: {
          master: 'client',
          initialValue: { id: 'cl-1', clientName: 'Alpha Corp' },
          returnUrl: ROUTE_ENDPOINTS.MASTERS.GLOBAL.CLIENTS.LIST,
        },
      },
    });
  });

  it('should open menu access dialog when a single client is selected', () => {
    const client = { id: 101, name: 'Client 101' } as any;
    component.openMenuAccessDialog(client);
    expect(component.selectedRow()).toEqual(client);
    expect(component.showMenuAccessDialog()).toBe(true);
  });

  it('should warn when opening menu access dialog without a selected client', () => {
    component.selectedRow.set(null);
    component.openMenuAccessDialog(null);
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'warn' }),
    );
    expect(component.showMenuAccessDialog()).toBe(false);
  });

  it('should save role component map on menu access confirm and reload data', () => {
    const payload = { roleId: 'r-1', components: [{ componentId: 1, actions: ['READ'] }] };
    component.onMenuAccessConfirm(payload);
    expect(roleMenuMappingServiceMock.saveRoleComponentMap).toHaveBeenCalledWith(payload);
    expect(component.showMenuAccessDialog()).toBe(false);
    expect(clientServiceMock.getClients).toHaveBeenCalled();
  });

  it('should close dialog and clear selected client on menu access cancel when not saving', () => {
    component.selectedRow.set({ id: 101 } as any);
    component.showMenuAccessDialog.set(true);
    component.onMenuAccessCancel();
    expect(component.showMenuAccessDialog()).toBe(false);
    expect(component.selectedRow()).toBeNull();
  });
});
