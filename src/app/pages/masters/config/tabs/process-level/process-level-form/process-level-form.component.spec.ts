import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { NotificationService, TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { ConfigService } from '../../../services/config.service';
import { ProcessLevelFormComponent } from './process-level-form.component';

describe('ProcessLevelFormComponent', () => {
  let fixture: ComponentFixture<ProcessLevelFormComponent>;
  let component: ProcessLevelFormComponent;
  let configServiceMock: {
    addProcessLevel: ReturnType<typeof vi.fn>;
    updateProcessLevel: ReturnType<typeof vi.fn>;
    getProcessDetail: ReturnType<typeof vi.fn>;
    getQuickCodeOptions: ReturnType<typeof vi.fn>;
    getCountries: ReturnType<typeof vi.fn>;
    getStates: ReturnType<typeof vi.fn>;
  };
  let apiClientMock: {
    post: ReturnType<typeof vi.fn>;
  };
  let routerMock: {
    navigate: ReturnType<typeof vi.fn>;
  };
  let notificationServiceMock: {
    success: ReturnType<typeof vi.fn>;
    error: ReturnType<typeof vi.fn>;
    warning: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    configServiceMock = {
      addProcessLevel: vi.fn().mockReturnValue(
        of({ status: 'success', data: { id: 101, parameterCode: 'PL00101' } }),
      ),
      updateProcessLevel: vi.fn().mockReturnValue(
        of({ status: 'success', data: { id: 101, parameterCode: 'PL00101' } }),
      ),
      getProcessDetail: vi.fn().mockReturnValue(
        of({
          status: 'success',
          data: {
            id: 101,
            parameterCode: 'PL00101',
            mainParameterId: 'QC-1',
            subParameter: 'ISO Certification',
            weightage: 15,
            parameterTypeId: 'QC-2',
            country: 'India',
            state: 'Delhi',
            mandatory: 'YES',
            isActive: true,
          },
        }),
      ),
      getQuickCodeOptions: vi.fn().mockReturnValue(of([{ label: 'Option 1', value: 'QC-1' }])),
      getCountries: vi.fn().mockReturnValue(of([{ label: 'India', value: 'India' }])),
      getStates: vi.fn().mockReturnValue(of([{ label: 'All', value: 'All' }, { label: 'Delhi', value: 'Delhi' }])),
    };

    apiClientMock = {
      post: vi.fn().mockReturnValue(of({ data: { data: [] } })),
    };

    routerMock = {
      navigate: vi.fn().mockResolvedValue(true),
    };

    notificationServiceMock = {
      success: vi.fn(),
      error: vi.fn(),
      warning: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [ProcessLevelFormComponent],
      providers: [
        SessionStore,
        TranslationService,
        { provide: ConfigService, useValue: configServiceMock },
        { provide: ApiClientService, useValue: apiClientMock },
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
        { provide: NotificationService, useValue: notificationServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProcessLevelFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the form component with all 30 fields plus legacy fields', () => {
    expect(component).toBeTruthy();
    const controls = component.editForm.controls;

    // 30 Updated fields
    expect(controls['parameterCode']).toBeDefined();
    expect(controls['mainParameterId']).toBeDefined();
    expect(controls['subParameter']).toBeDefined();
    expect(controls['weightage']).toBeDefined();
    expect(controls['parameterTypeId']).toBeDefined();
    expect(controls['parameterAssessment']).toBeDefined();
    expect(controls['lastDateAmendment']).toBeDefined();
    expect(controls['hintForParameter']).toBeDefined();
    expect(controls['domainId']).toBeDefined();
    expect(controls['country']).toBeDefined();
    expect(controls['state']).toBeDefined();
    expect(controls['mandatory']).toBeDefined();
    expect(controls['apiSourceId']).toBeDefined();
    expect(controls['apiUrl']).toBeDefined();
    expect(controls['responseTypeId']).toBeDefined();
    expect(controls['serviceId']).toBeDefined();
    expect(controls['subServiceId']).toBeDefined();
    expect(controls['auditTaskApplicable']).toBeDefined();
    expect(controls['dataAnalysisApplicable']).toBeDefined();
    expect(controls['complianceAmendments']).toBeDefined();
    expect(controls['sourceId']).toBeDefined();
    expect(controls['overallGroupingValueId']).toBeDefined();
    expect(controls['transport']).toBeDefined();
    expect(controls['warehouse']).toBeDefined();
    expect(controls['accessDataFromApi']).toBeDefined();
    expect(controls['questions']).toBeDefined();
    expect(controls['standardMandatory']).toBeDefined();
    expect(controls['specialCommodityValueId']).toBeDefined();
    expect(controls['productCategoryId']).toBeDefined();
    expect(controls['isActive']).toBeDefined();

    // Legacy fields
    expect(controls['processScope']).toBeDefined();
    expect(controls['moduleId']).toBeDefined();
    expect(controls['subModuleId']).toBeDefined();
    expect(controls['componentId']).toBeDefined();
    expect(controls['parameterName']).toBeDefined();
    expect(controls['parameterValue']).toBeDefined();
    expect(controls['impact']).toBeDefined();
    expect(controls['remark']).toBeDefined();
  });

  it('should initialize with correct default values', () => {
    const val = component.editForm.getRawValue();
    expect(val.country).toBe('India');
    expect(val.state).toBe('All');
    expect(val.mandatory).toBe('NO');
    expect(val.accessDataFromApi).toBe('NO');
    expect(val.standardMandatory).toBe('STANDARD');
    expect(val.isActive).toBe(true);
    expect(val.processScope).toBe('Company');
    expect(val.parameterValue).toBe('Standard');
  });

  it('should mark all controls as touched if submitted when invalid', () => {
    component.editForm.controls['mainParameterId'].setValue(null);
    component.editForm.controls['subParameter'].setValue('');
    component.onSubmit();

    expect(component.editForm.invalid).toBe(true);
    expect(component.editForm.controls['mainParameterId'].touched).toBe(true);
    expect(component.editForm.controls['subParameter'].touched).toBe(true);
    expect(notificationServiceMock.warning).toHaveBeenCalled();
    expect(configServiceMock.addProcessLevel).not.toHaveBeenCalled();
  });

  it('should call addProcessLevel when in add mode and valid', () => {
    component.editForm.patchValue({
      mainParameterId: 'QC-1',
      subParameter: 'Fire Safety Standard',
      weightage: 20,
      country: 'India',
      state: 'Delhi',
      mandatory: 'YES',
    });

    component.onSubmit(true);

    expect(configServiceMock.addProcessLevel).toHaveBeenCalled();
    const payload = configServiceMock.addProcessLevel.mock.calls[0][0];
    expect(payload.mainParameterId).toBe('QC-1');
    expect(payload.subParameter).toBe('Fire Safety Standard');
    expect(payload.weightage).toBe(20);
    expect(payload.mandatory).toBe('YES');
    expect(payload.isActive).toBe(true);
    expect(notificationServiceMock.success).toHaveBeenCalled();
    expect(routerMock.navigate).toHaveBeenCalledWith(['/masters/config/master-configs'], {
      queryParams: { tab: 'process-level' },
    });
  });

  it('should call updateProcessLevel when in edit mode', () => {
    component.mode.set('edit');
    component.processLevelId.set('101');
    component.editForm.patchValue({
      mainParameterId: 'QC-1',
      subParameter: 'Fire Safety Standard Updated',
    });

    component.onSubmit(false);

    expect(configServiceMock.updateProcessLevel).toHaveBeenCalledWith(
      '101',
      expect.objectContaining({
        subParameter: 'Fire Safety Standard Updated',
      }),
    );
    expect(notificationServiceMock.success).toHaveBeenCalled();
  });

  it('should navigate to returnUrl on cancel', () => {
    component.onCancel();
    expect(routerMock.navigate).toHaveBeenCalledWith(['/masters/config/master-configs'], {
      queryParams: { tab: 'process-level' },
    });
  });

  it('should cascade state when country changes', () => {
    component.editForm.controls['country'].setValue('United States');
    expect(configServiceMock.getStates).toHaveBeenCalledWith('United States');
  });
});
