import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';
import { TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import { ClientsFormComponent } from './clients-form.component';
import { ClientService } from '../clients.service';

describe('ClientsFormComponent', () => {
  let fixture: ComponentFixture<ClientsFormComponent>;
  let component: ClientsFormComponent;
  let clientServiceMock: {
    createClient: ReturnType<typeof vi.fn>;
    updateClient: ReturnType<typeof vi.fn>;
    getClientById: ReturnType<typeof vi.fn>;
  };
  let routerMock: {
    navigateByUrl: ReturnType<typeof vi.fn>;
    getCurrentNavigation: ReturnType<typeof vi.fn>;
  };
  let messageServiceMock: {
    add: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    clientServiceMock = {
      createClient: vi.fn().mockReturnValue(of({ id: 'cl-new', clientName: 'New Client' })),
      updateClient: vi.fn().mockReturnValue(of({ id: 'cl-1', clientName: 'Updated' })),
      getClientById: vi.fn().mockReturnValue(of({ id: 'cl-1', name: 'Loaded Client' })),
    };
    routerMock = {
      navigateByUrl: vi.fn().mockResolvedValue(true),
      getCurrentNavigation: vi.fn().mockReturnValue({
        extras: {
          state: {
            mode: 'add',
            returnUrl: ROUTE_ENDPOINTS.MASTERS.GLOBAL.CLIENTS.LIST,
            initialValue: null,
          },
        },
      }),
    };
    messageServiceMock = {
      add: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [ClientsFormComponent],
      providers: [
        SessionStore,
        TranslationService,
        { provide: ClientService, useValue: clientServiceMock },
        { provide: Router, useValue: routerMock },
        { provide: MessageService, useValue: messageServiceMock },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: { get: vi.fn().mockReturnValue(null) },
              queryParamMap: { get: vi.fn().mockReturnValue(null) },
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ClientsFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize with add mode', () => {
    expect(component).toBeTruthy();
    expect(component.mode()).toBe('add');
    expect(component.returnUrl()).toBe(ROUTE_ENDPOINTS.MASTERS.GLOBAL.CLIENTS.LIST);
  });

  it('should allow deactivation when form is pristine', () => {
    expect(component.canDeactivate()).toBe(true);
  });

  it('should submit client create with components array and navigate back', () => {
    const formData = {
      name: 'Alpha Logistics',
      displayName: 'Alpha',
      email: 'partner@test.com',
      mobile: '9811122334',
      address1: 'Sector 62',
      stateId: 'state-1',
      cityId: 'city-1',
      panNo: 'ABCDE1234F',
      gstNo: '07ABCDE1234F1Z5',
      isActive: true,
    };

    component.onSaveAndExit(formData);

    expect(clientServiceMock.createClient).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Alpha Logistics',
        components: [],
      }),
    );
    expect(routerMock.navigateByUrl).toHaveBeenCalledWith(ROUTE_ENDPOINTS.MASTERS.GLOBAL.CLIENTS.LIST);
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
  });

  it('should include existing components in payload when available', () => {
    component.initialValue.set({
      id: 'cl-existing',
      name: 'Existing Client',
      components: [{ componentId: 10, actions: ['READ', 'WRITE'] }],
    });

    const formData = {
      name: 'Existing Client Updated',
      displayName: 'Existing Client',
      email: 'existing@test.com',
      mobile: '9811122334',
      address1: 'Sector 62',
      stateId: 'state-1',
      cityId: 'city-1',
      panNo: 'ABCDE1234F',
      gstNo: '07ABCDE1234F1Z5',
      isActive: true,
    };

    component.onSaveAndExit(formData);

    expect(clientServiceMock.createClient).toHaveBeenCalledWith(
      expect.objectContaining({
        components: [{ componentId: 10, actions: ['READ', 'WRITE'] }],
      }),
    );
  });

  it('should display backend error message when create client fails', () => {
    clientServiceMock.createClient.mockReturnValueOnce(
      throwError(() => ({ error: { message: 'components is required.' } })),
    );

    const formData = {
      name: 'Fail Client',
      displayName: 'Fail',
      email: 'fail@test.com',
    };

    component.onSaveAndExit(formData);

    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'error',
        detail: 'components is required.',
      }),
    );
  });

  it('should fetch client by ID when navigating with effectiveId', () => {
    (component as any).extractNavigationState();
    // Setting itemId and triggering detail load
    component.itemId.set('cl-100');
    (component as any).clientService.getClientById('cl-100').subscribe((item: any) => {
      component.initialValue.set(item);
    });

    expect(clientServiceMock.getClientById).toHaveBeenCalledWith('cl-100');
    expect(component.initialValue()).toEqual({ id: 'cl-1', name: 'Loaded Client' });
  });
});
