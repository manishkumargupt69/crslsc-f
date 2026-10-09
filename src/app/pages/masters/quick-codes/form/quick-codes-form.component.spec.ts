import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';
import { TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { QuickCodesFormComponent } from './quick-codes-form.component';
import { QuickCodeService } from '../quick-codes.service';

describe('QuickCodesFormComponent', () => {
  let fixture: ComponentFixture<QuickCodesFormComponent>;
  let component: QuickCodesFormComponent;
  let quickCodeServiceMock: {
    createQuickCode: ReturnType<typeof vi.fn>;
    updateQuickCode: ReturnType<typeof vi.fn>;
  };
  let routerMock: {
    navigateByUrl: ReturnType<typeof vi.fn>;
    getCurrentNavigation: ReturnType<typeof vi.fn>;
  };
  let messageServiceMock: {
    add: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    quickCodeServiceMock = {
      createQuickCode: vi.fn().mockReturnValue(of({ id: 'qc-new', codeType: 'STATUS' })),
      updateQuickCode: vi.fn().mockReturnValue(of({ id: 'qc-1', codeType: 'STATUS' })),
    };
    routerMock = {
      navigateByUrl: vi.fn().mockResolvedValue(true),
      getCurrentNavigation: vi.fn().mockReturnValue({
        extras: {
          state: {
            mode: 'add',
            returnUrl: '/masters/quick-codes',
            initialValue: null,
          },
        },
      }),
    };
    messageServiceMock = {
      add: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [QuickCodesFormComponent],
      providers: [
        SessionStore,
        TranslationService,
        { provide: QuickCodeService, useValue: quickCodeServiceMock },
        { provide: Router, useValue: routerMock },
        { provide: MessageService, useValue: messageServiceMock },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: {
                get: vi.fn().mockReturnValue(null),
              },
              queryParamMap: {
                get: vi.fn().mockReturnValue(null),
              },
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(QuickCodesFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize with extracted navigation state (add mode)', () => {
    expect(component).toBeTruthy();
    expect(component.mode()).toBe('add');
    expect(component.returnUrl()).toBe('/masters/quick-codes');
    expect(component.isSubmitting()).toBe(false);
  });

  it('should allow deactivation if form is pristine', () => {
    expect(component.canDeactivate()).toBe(true);
  });

  it('should create record on submit in add mode and navigate back', () => {
    const formData = {
      codeType: 'PAYMENT',
      codeValue: 'CASH',
      description: 'Cash payment',
      isActive: true,
    };

    component.onSubmit(formData);

    expect(quickCodeServiceMock.createQuickCode).toHaveBeenCalledWith(
      expect.objectContaining({
        codeType: 'PAYMENT',
        codeValue: 'CASH',
        description: 'Cash payment',
        isActive: true,
      }),
    );
    expect(component.isSubmitting()).toBe(false);
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
    expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/masters/quick-codes');
  });

  it('should save record without exiting when onSave is called', () => {
    const formData = {
      codeType: 'PAYMENT',
      codeValue: 'DRAFT_CASH',
      description: 'Draft payment',
      isActive: true,
    };

    component.onSave(formData);

    expect(quickCodeServiceMock.createQuickCode).toHaveBeenCalledWith(
      expect.objectContaining({
        codeType: 'PAYMENT',
        codeValue: 'DRAFT_CASH',
      }),
    );
    expect(component.isSubmitting()).toBe(false);
    expect(routerMock.navigateByUrl).not.toHaveBeenCalled();
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
  });

  it('should save record and navigate back when onSaveAndExit is called', () => {
    const formData = {
      codeType: 'PAYMENT',
      codeValue: 'EXIT_CASH',
      description: 'Exit payment',
      isActive: true,
    };

    component.onSaveAndExit(formData);

    expect(quickCodeServiceMock.createQuickCode).toHaveBeenCalledWith(
      expect.objectContaining({
        codeType: 'PAYMENT',
        codeValue: 'EXIT_CASH',
      }),
    );
    expect(component.isSubmitting()).toBe(false);
    expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/masters/quick-codes');
  });

  it('should update record on submit in edit mode and navigate back', () => {
    component.mode.set('edit');
    component.itemId.set('qc-123');

    const formData = {
      codeType: 'PAYMENT',
      codeValue: 'CREDIT',
      description: 'Credit payment',
      isActive: true,
    };

    component.onSubmit(formData);

    expect(quickCodeServiceMock.updateQuickCode).toHaveBeenCalledWith(
      'qc-123',
      expect.objectContaining({
        codeType: 'PAYMENT',
        codeValue: 'CREDIT',
        description: 'Credit payment',
        isActive: true,
      }),
    );
    expect(component.isSubmitting()).toBe(false);
    expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/masters/quick-codes');
  });

  it('should navigate to returnUrl on cancel', () => {
    component.onCancel();
    expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/masters/quick-codes');
  });

  it('should handle submit error gracefully and reset isSubmitting', () => {
    quickCodeServiceMock.createQuickCode.mockReturnValue(
      throwError(() => new Error('Server error')),
    );

    component.onSubmit({ codeType: 'TEST', codeValue: 'ERR' });

    expect(component.isSubmitting()).toBe(false);
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'error' }),
    );
  });
});
