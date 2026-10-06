import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { CommonFunctionService } from '@/core/services/common-function.service';
import { RoleManagementService } from '@/core/services/role-management.service';
import { ConfigService } from '../../services/config.service';
import { ProcessLevelComponent } from './process-level.component';

describe('ProcessLevelComponent', () => {
  let fixture: ComponentFixture<ProcessLevelComponent>;
  let component: ProcessLevelComponent;
  let configServiceMock: {
    getProcessLevel: ReturnType<typeof vi.fn>;
    deleteProcessLevel: ReturnType<typeof vi.fn>;
    updateProcessLevel: ReturnType<typeof vi.fn>;
  };
  let roleManagementServiceMock: {
    getPermissionsForComponent: ReturnType<typeof vi.fn>;
  };
  let commonFunctionServiceMock: {
    getCurrentUserClientId: ReturnType<typeof vi.fn>;
  };
  let routerMock: {
    navigate: ReturnType<typeof vi.fn>;
    url: string;
  };
  let confirmationServiceMock: {
    confirm: ReturnType<typeof vi.fn>;
  };
  let messageServiceMock: {
    add: ReturnType<typeof vi.fn>;
  };

  const mockRows = [
    {
      id: 101,
      parameterCode: 'PL00101',
      mainParameter: 'Regulatory Compliance',
      subParameter: 'ISO 45001',
      weightage: 15,
      parameterType: 'Regulatory',
      domain: 'FMCG',
      country: 'India',
      state: 'Delhi',
      mandatory: 'YES',
      isActive: true,
      parameterValue: 'Standard',
      processScope: 'Company',
    },
  ];

  beforeEach(async () => {
    configServiceMock = {
      getProcessLevel: vi.fn().mockReturnValue(
        of({ status: 'success', data: { data: mockRows, totalRecords: 1 } }),
      ),
      deleteProcessLevel: vi.fn().mockReturnValue(
        of({ status: 'success', message: 'Deleted' }),
      ),
      updateProcessLevel: vi.fn().mockReturnValue(
        of({ status: 'success', message: 'Updated' }),
      ),
    };

    roleManagementServiceMock = {
      getPermissionsForComponent: vi.fn().mockReturnValue({
        read: true,
        write: true,
        delete: true,
      }),
    };

    commonFunctionServiceMock = {
      getCurrentUserClientId: vi.fn().mockReturnValue(1000),
    };

    routerMock = {
      navigate: vi.fn().mockResolvedValue(true),
      url: '/masters/config/master-configs',
    };

    confirmationServiceMock = {
      confirm: vi.fn(),
    };

    messageServiceMock = {
      add: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [ProcessLevelComponent],
      providers: [
        { provide: ConfigService, useValue: configServiceMock },
        { provide: RoleManagementService, useValue: roleManagementServiceMock },
        { provide: CommonFunctionService, useValue: commonFunctionServiceMock },
        { provide: Router, useValue: routerMock },
        {
          provide: ActivatedRoute,
          useValue: {
            queryParams: of({}),
          },
        },
        { provide: ConfirmationService, useValue: confirmationServiceMock },
        { provide: MessageService, useValue: messageServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProcessLevelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the component and load data', () => {
    expect(component).toBeTruthy();
    expect(configServiceMock.getProcessLevel).toHaveBeenCalled();
    expect(component.rowData.length).toBe(1);
    expect(component.totalItems).toBe(1);
  });

  it('should navigate to form on addData', () => {
    component.addData();
    expect(routerMock.navigate).toHaveBeenCalledWith(
      ['/masters/config/master-configs/process-level-form'],
      {
        queryParams: { mode: 'add', returnUrl: '/masters/config/master-configs' },
      },
    );
  });

  it('should navigate to edit form with ID when clientId is 1000', () => {
    commonFunctionServiceMock.getCurrentUserClientId.mockReturnValue(1000);
    const row = mockRows[0];
    component.editData(row);

    expect(routerMock.navigate).toHaveBeenCalledWith(
      ['/masters/config/master-configs/process-level-form/101'],
      {
        state: { row },
      },
    );
  });

  it('should open inline dialog for edit when clientId is not 1000', () => {
    commonFunctionServiceMock.getCurrentUserClientId.mockReturnValue(2000);
    const row = mockRows[0];
    component.editData(row);

    expect(component.showParameterDialog).toBe(true);
    expect(component.parameterValueForm.value.parameterValue).toBe('Standard');
  });

  it('should navigate to view form with ID and viewOnly flag on viewData', () => {
    const row = mockRows[0];
    component.viewData(row);

    expect(routerMock.navigate).toHaveBeenCalledWith(
      ['/masters/config/master-configs/process-level-form/101'],
      {
        state: { row, viewOnly: true },
        queryParams: { mode: 'view' },
      },
    );
  });

  it('should prompt confirmation on delete and delete when confirmed', () => {
    component.confirmDelete('101');
    expect(confirmationServiceMock.confirm).toHaveBeenCalled();

    const confirmConfig = confirmationServiceMock.confirm.mock.calls[0][0];
    confirmConfig.accept();

    expect(configServiceMock.deleteProcessLevel).toHaveBeenCalledWith(['101']);
  });
});
