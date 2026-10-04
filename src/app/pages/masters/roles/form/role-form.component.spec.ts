import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { DynamicOptionsService, MasterFieldConfigService } from '@/shared/components/dynamic-form';
import { RoleFormComponent } from './role-form.component';
import { RoleService } from '../role.service';

describe('RoleFormComponent', () => {
  let fixture: ComponentFixture<RoleFormComponent>;
  let component: RoleFormComponent;

  let roleServiceMock: {
    createRole: ReturnType<typeof vi.fn>;
    updateRole: ReturnType<typeof vi.fn>;
    getRoleById: ReturnType<typeof vi.fn>;
  };
  let routerMock: {
    navigateByUrl: ReturnType<typeof vi.fn>;
    getCurrentNavigation: ReturnType<typeof vi.fn>;
  };
  let messageServiceMock: {
    add: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    roleServiceMock = {
      createRole: vi.fn().mockReturnValue(of({ status: 'success' })),
      updateRole: vi.fn().mockReturnValue(of({ status: 'success' })),
      getRoleById: vi.fn().mockReturnValue(
        of({
          id: 'role-1',
          code: 'R-0001',
          roleName: 'Operations Lead',
          admin: false,
        }),
      ),
    };

    routerMock = {
      navigateByUrl: vi.fn().mockResolvedValue(true),
      getCurrentNavigation: vi.fn().mockReturnValue({
        extras: {
          info: {
            master: 'role',
            mode: 'add',
            initialValue: {},
            returnUrl: '/masters/global/roles',
          },
        },
      }),
    };

    messageServiceMock = {
      add: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [RoleFormComponent],
      providers: [
        SessionStore,
        TranslationService,
        MasterFieldConfigService,
        DynamicOptionsService,
        { provide: RoleService, useValue: roleServiceMock },
        { provide: Router, useValue: routerMock },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: { get: vi.fn().mockReturnValue(null) },
              queryParamMap: { get: vi.fn().mockReturnValue(null) },
            },
          },
        },
        { provide: MessageService, useValue: messageServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RoleFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize with schemaKey "role" and default admin value false', () => {
    expect(component).toBeTruthy();
    expect(component.schemaKey()).toBe('role');
    expect(component.mode()).toBe('add');
    expect(component.isReadOnly()).toBe(false);

    const dynamicForm = component.dynamicFormRef();
    expect(dynamicForm).toBeTruthy();
    const form = dynamicForm?.form;
    expect(form?.get('admin')?.value).toBe(false);
  });

  it('should validate roleName as required', () => {
    const dynamicForm = component.dynamicFormRef();
    const form = dynamicForm?.form;
    const roleNameCtrl = form?.get('roleName');

    roleNameCtrl?.setValue('');
    expect(roleNameCtrl?.valid).toBe(false);
    expect(roleNameCtrl?.hasError('required')).toBe(true);

    roleNameCtrl?.setValue('Dispatcher');
    expect(roleNameCtrl?.valid).toBe(true);
  });

  it('should execute createRole and navigate onSaveAndExit', () => {
    component.onSaveAndExit({
      roleName: 'New Role',
      admin: false,
    });

    expect(roleServiceMock.createRole).toHaveBeenCalledWith({
      roleName: 'New Role',
      admin: false,
    });
    expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/masters/global/roles');
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'success',
      }),
    );
  });

  it('should execute updateRole when in edit mode', () => {
    component.mode.set('edit');
    component.itemId.set('role-99');

    component.onSaveAndExit({
      roleName: 'Updated Role',
      admin: true,
    });

    expect(roleServiceMock.updateRole).toHaveBeenCalledWith('role-99', {
      roleName: 'Updated Role',
      admin: true,
    });
    expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/masters/global/roles');
  });

  it('should prevent deactivation when form is dirty in add/edit mode', () => {
    const form = component.dynamicFormRef()?.form;
    form?.markAsDirty();

    expect(component.canDeactivate()).toBe(false);

    form?.markAsPristine();
    expect(component.canDeactivate()).toBe(true);
  });

  it('should allow deactivation in view mode regardless of dirty state', () => {
    component.mode.set('view');
    const form = component.dynamicFormRef()?.form;
    form?.markAsDirty();

    expect(component.canDeactivate()).toBe(true);
  });
});
