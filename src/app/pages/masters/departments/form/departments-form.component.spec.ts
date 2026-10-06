import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import { TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { MasterFieldConfigService } from '@/shared/dynamic-form';
import { DepartmentsFormComponent } from './departments-form.component';
import { DepartmentsService } from '../departments.service';

describe('DepartmentsFormComponent', () => {
  let component: DepartmentsFormComponent;
  let fixture: ComponentFixture<DepartmentsFormComponent>;
  let departmentsServiceMock: any;
  let routerMock: {
    navigateByUrl: ReturnType<typeof vi.fn>;
    getCurrentNavigation: ReturnType<typeof vi.fn>;
  };
  let messageServiceMock: {
    add: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    departmentsServiceMock = {
      getDepartmentById: vi.fn().mockReturnValue(
        of({
          id: 'dept-1',
          name: 'Logistics',
          description: 'Logistics Department',
          hodId: 'emp-1',
          hod: { id: 'emp-1', nameCode: 'EMP001' },
        }),
      ),
      createDepartment: vi.fn().mockReturnValue(
        of({
          status: 'success',
          data: { id: 'dept-new' },
        }),
      ),
      updateDepartment: vi.fn().mockReturnValue(
        of({
          status: 'success',
        }),
      ),
    };

    routerMock = {
      navigateByUrl: vi.fn().mockResolvedValue(true),
      getCurrentNavigation: vi.fn().mockReturnValue({
        extras: {
          state: {
            info: {
              master: 'department',
              initialValue: {},
              returnUrl: '/masters/global/departments',
            },
          },
        },
      }),
    };

    messageServiceMock = {
      add: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [DepartmentsFormComponent],
      providers: [
        SessionStore,
        TranslationService,
        MasterFieldConfigService,
        { provide: DepartmentsService, useValue: departmentsServiceMock },
        { provide: Router, useValue: routerMock },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: { get: () => null },
              queryParamMap: { get: () => null },
            },
          },
        },
        { provide: MessageService, useValue: messageServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DepartmentsFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize in add mode by default', () => {
    expect(component).toBeTruthy();
    expect(component.mode()).toBe('add');
    expect(component.returnUrl()).toBe('/masters/global/departments');
  });

  it('should verify schema validation: name is required, hodId is optional, description max 250', () => {
    const configService = TestBed.inject(MasterFieldConfigService);
    const schema = configService.getSchema('department');
    expect(schema).toBeTruthy();

    const fields = schema!.groups[0].fields;
    const hodField = fields.find((f) => f.name === 'hodId');
    const nameField = fields.find((f) => f.name === 'name');
    const descField = fields.find((f) => f.name === 'description');

    // 1. hodId is optional dynamic dropdown
    expect(hodField).toBeTruthy();
    expect(hodField!.type).toBe('select');
    expect(hodField!.validations?.required).toBeFalsy();
    expect(hodField!.options?.endpoint).toBe('employee/search-employee');
    expect(hodField!.options?.optionLabel).toBe('nameCode');

    // 2. name is required text with firstLetterUpper
    expect(nameField).toBeTruthy();
    expect(nameField!.type).toBe('text');
    expect(nameField!.validations?.required).toBe(true);
    expect(nameField!.transformType).toBe('firstLetterUpper');
    expect(nameField!.customErrorMessages?.['required']).toBe('Department name is required');

    // 3. description is optional with maxLength 250
    expect(descField).toBeTruthy();
    expect(descField!.validations?.required).toBeFalsy();
    expect(descField!.validations?.maxLength).toBe(250);
    expect(descField!.transformType).toBe('firstLetterUpper');
    expect(descField!.customErrorMessages?.['maxLength']).toBe('Description cannot exceed 250 characters');
  });

  it('should call createDepartment and navigate to returnUrl on Save & Exit', () => {
    const formData = {
      name: 'Operations',
      description: 'Fleet & warehouse ops',
      hodId: 'emp-10',
    };

    component.onSaveAndExit(formData);

    expect(departmentsServiceMock.createDepartment).toHaveBeenCalledWith(
      expect.objectContaining(formData),
    );
    expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/masters/global/departments');
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
  });

  it('should call createDepartment and reset form without navigation on Save & Stay', () => {
    const formData = {
      name: 'Procurement',
      description: 'Vendor purchasing',
    };

    component.onSaveAndStay(formData);

    expect(departmentsServiceMock.createDepartment).toHaveBeenCalledWith(
      expect.objectContaining(formData),
    );
    expect(routerMock.navigateByUrl).not.toHaveBeenCalled();
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
  });

  it('should call updateDepartment on edit mode submission', () => {
    component.mode.set('edit');
    component.departmentId.set('dept-1');

    const updateData = {
      name: 'Operations & Logistics',
      description: 'Updated description',
      hodId: 'emp-12',
    };

    component.onSaveAndExit(updateData);

    expect(departmentsServiceMock.updateDepartment).toHaveBeenCalledWith(
      'dept-1',
      expect.objectContaining(updateData),
    );
    expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/masters/global/departments');
  });

  it('should fetch details when navigated directly with param id and no initialValue', () => {
    (component as any).route = {
      snapshot: {
        paramMap: { get: (k: string) => (k === 'id' ? 'dept-1' : null) },
        queryParamMap: { get: () => null },
      },
    };

    (component as any).loadDepartmentDetail('dept-1');

    expect(departmentsServiceMock.getDepartmentById).toHaveBeenCalledWith('dept-1');
    expect(component.initialValue()['name']).toBe('Logistics');
    expect(component.initialValue()['hodId']).toBe('emp-1');
  });

  it('should canDeactivate safely when form is pristine or in view mode', () => {
    expect(component.canDeactivate()).toBe(true);

    component.mode.set('view');
    expect(component.canDeactivate()).toBe(true);
  });
});
