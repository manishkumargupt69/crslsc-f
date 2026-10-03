import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { BranchesFormComponent } from './branches-form.component';
import { BranchesService } from '../branches.service';

describe('BranchesFormComponent', () => {
  let fixture: ComponentFixture<BranchesFormComponent>;
  let component: BranchesFormComponent;
  let branchServiceMock: {
    createBranch: ReturnType<typeof vi.fn>;
    updateBranch: ReturnType<typeof vi.fn>;
    getBranchById: ReturnType<typeof vi.fn>;
  };
  let routerMock: {
    navigateByUrl: ReturnType<typeof vi.fn>;
    getCurrentNavigation: ReturnType<typeof vi.fn>;
  };
  let messageServiceMock: {
    add: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    branchServiceMock = {
      createBranch: vi.fn().mockReturnValue(
        of({ id: 'br-new', branchCode: 'BR-NEW', branchName: 'New Branch' }),
      ),
      updateBranch: vi.fn().mockReturnValue(
        of({ id: 'br-1', branchCode: 'BR-DEL-01', branchName: 'Updated' }),
      ),
      getBranchById: vi.fn().mockReturnValue(of(null)),
    };
    routerMock = {
      navigateByUrl: vi.fn().mockResolvedValue(true),
      getCurrentNavigation: vi.fn().mockReturnValue({
        extras: {
          state: {
            mode: 'add',
            returnUrl: '/masters/branches',
            initialValue: null,
          },
        },
      }),
    };
    messageServiceMock = {
      add: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [BranchesFormComponent],
      providers: [
        SessionStore,
        TranslationService,
        { provide: BranchService, useValue: branchServiceMock },
        { provide: Router, useValue: routerMock },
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
    expect(component.returnUrl()).toBe('/masters/branches');
  });

  it('should allow deactivation when form is pristine', () => {
    expect(component.canDeactivate()).toBe(true);
  });

  it('should submit branch create and navigate back', () => {
    const formData = {
      branchCode: 'BR-HYD-07',
      branchName: 'Hyderabad Transit Hub',
      branchType: 'Hub',
      phone: '+91 40 1234 5678',
      email: 'hyd.hub@clsrc.com',
      city: 'Hyderabad',
      isActive: true,
    };

    component.onSubmit(formData);

    expect(branchServiceMock.createBranch).toHaveBeenCalledWith(formData);
    expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/masters/branches');
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
  });
});
