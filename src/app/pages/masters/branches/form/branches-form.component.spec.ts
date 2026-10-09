import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';
import { NotificationService, TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { BranchesFormComponent } from './branches-form.component';
import { BranchService } from '../branches.service';

describe('BranchesFormComponent', () => {
  let fixture: ComponentFixture<BranchesFormComponent>;
  let component: BranchesFormComponent;
  let branchServiceMock: any;
  let routerMock: {
    navigateByUrl: ReturnType<typeof vi.fn>;
    getCurrentNavigation: ReturnType<typeof vi.fn>;
  };
  let messageServiceMock: {
    add: ReturnType<typeof vi.fn>;
  };
  let notificationServiceMock: {
    success: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
    warning: ReturnType<typeof vi.fn>;
    info: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    branchServiceMock = {
      createBranch: vi.fn().mockReturnValue(
        of({ status: 'success', data: { id: 'br-new', branchCode: 'BR-NEW', branchName: 'New Branch' } }),
      ),
      updateBranch: vi.fn().mockReturnValue(
        of({ status: 'success', data: { id: 'br-1', branchCode: 'BR-DEL-01', branchName: 'Updated' } }),
      ),
      getBranchById: vi.fn().mockReturnValue(of({ status: 'success', data: null })),
      getLocationCoordinates: vi.fn().mockReturnValue(of({ latitude: 28.6139, longitude: 77.209 })),
      getBranchStatuses: vi.fn().mockReturnValue(of([])),
      getBranchTypes: vi.fn().mockReturnValue(of([])),
      getBranchManagers: vi.fn().mockReturnValue(of([])),
      getOfferedServices: vi.fn().mockReturnValue(of([])),
      getStates: vi.fn().mockReturnValue(of([])),
      getZones: vi.fn().mockReturnValue(of([])),
      getCountries: vi.fn().mockReturnValue(of([])),
      getCities: vi.fn().mockReturnValue(of([])),
      getPostalCodes: vi.fn().mockReturnValue(of([])),
    };
    routerMock = {
      navigateByUrl: vi.fn().mockResolvedValue(true),
      getCurrentNavigation: vi.fn().mockReturnValue({
        extras: {
          state: {
            mode: 'add',
            returnUrl: '/masters/global/branch',
            initialValue: null,
          },
        },
      }),
    };
    messageServiceMock = {
      add: vi.fn(),
    };
    notificationServiceMock = {
      success: vi.fn(),
      error: vi.fn(),
      warning: vi.fn(),
      info: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [BranchesFormComponent],
      providers: [
        SessionStore,
        TranslationService,
        { provide: BranchService, useValue: branchServiceMock },
        { provide: Router, useValue: routerMock },
        { provide: NotificationService, useValue: notificationServiceMock },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: { get: () => null },
              queryParamMap: { get: () => null },
              params: {},
            },
          },
        },
        { provide: MessageService, useValue: messageServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BranchesFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize with add mode', () => {
    expect(component).toBeTruthy();
    expect(component.mode()).toBe('add');
    expect(component.returnUrl()).toBe('/masters/global/branch');
  });

  it('should initialize form with pristine state', () => {
    expect(component.form.pristine).toBe(true);
  });

  it('should lookup coordinates on address blur', () => {
    component.form.patchValue({ branchAddress1: 'Connaught Place, New Delhi' });
    component.onAddressBlur();

    expect(branchServiceMock.getLocationCoordinates).toHaveBeenCalledWith('Connaught Place, New Delhi');
    expect(component.form.get('latitude')?.value).toBe(28.6139);
    expect(component.form.get('longitude')?.value).toBe(77.209);
  });

  it('should submit branch create and navigate back', () => {
    component.form.patchValue({
      branchCode: 'BR-HYD-07',
      branchName: 'Hyderabad Transit Hub',
      branchStatusId: 'bs-1',
      branchTypes: ['type-1'],
      branchOpenDate: new Date('2025-01-01'),
      branchManagerId: 'mgr-1',
      branchAddress1: 'Address 1',
      stateId: 's-1',
      cityId: 'c-1',
      postalCodeId: 'p-1',
      contactPerson: 'Manager',
      contactPhone: '9876543210',
      contactEmail: 'hyd.hub@clsrc.com',
    });

    component.onSave(true);

    expect(branchServiceMock.createBranch).toHaveBeenCalled();
    expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/masters/global/branch');
    expect(notificationServiceMock.success).toHaveBeenCalledWith('common.saveSuccess');
  });

  it('should block submission if detail loading failed', () => {
    component.hasDetailLoadError.set(true);
    component.onSave(true);

    expect(notificationServiceMock.error).toHaveBeenCalledWith('errorMessages.serverError');
    expect(branchServiceMock.createBranch).not.toHaveBeenCalled();
    expect(branchServiceMock.updateBranch).not.toHaveBeenCalled();
  });
});
