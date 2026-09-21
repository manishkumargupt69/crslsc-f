import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { ClientsFormComponent } from './clients-form.component';
import { ClientService } from './clients.service';

describe('ClientsFormComponent', () => {
  let fixture: ComponentFixture<ClientsFormComponent>;
  let component: ClientsFormComponent;
  let clientServiceMock: {
    createClient: ReturnType<typeof vi.fn>;
    updateClient: ReturnType<typeof vi.fn>;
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
    };
    routerMock = {
      navigateByUrl: vi.fn().mockResolvedValue(true),
      getCurrentNavigation: vi.fn().mockReturnValue({
        extras: {
          state: {
            mode: 'add',
            returnUrl: '/masters/clients',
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
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ClientsFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize with add mode', () => {
    expect(component).toBeTruthy();
    expect(component.mode()).toBe('add');
    expect(component.returnUrl()).toBe('/masters/clients');
  });

  it('should allow deactivation when form is pristine', () => {
    expect(component.canDeactivate()).toBe(true);
  });

  it('should submit client create and navigate back', () => {
    const formData = {
      clientCode: 'CLI-99',
      clientName: 'New Logistics Partner',
      email: 'partner@test.com',
      phone: '+1 234',
      isActive: true,
      addresses: [],
    };

    component.onSubmit(formData);

    expect(clientServiceMock.createClient).toHaveBeenCalledWith(formData);
    expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/masters/clients');
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
  });
});
