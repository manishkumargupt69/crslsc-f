import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, ActivatedRoute } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { MainParameterFormComponent } from './main-parameter-form.component';
import { MainParameterService } from '../services/main-parameter.service';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { QUICK_CODE_ENDPOINTS, COUNTRY_ENDPOINTS, STATE_ENDPOINTS, SUB_SERVICE_ENDPOINTS } from '@/apiEndPoint';

describe('MainParameterFormComponent', () => {
  let component: MainParameterFormComponent;
  let fixture: ComponentFixture<MainParameterFormComponent>;
  let serviceSpy: jasmine.SpyObj<MainParameterService>;
  let routerSpy: jasmine.SpyObj<Router>;
  let utilitySpy: jasmine.SpyObj<UtilityService>;
  let translationSpy: jasmine.SpyObj<TranslationService>;

  beforeEach(async () => {
    serviceSpy = jasmine.createSpyObj('MainParameterService', [
      'createMainParameter',
      'updateMainParameter',
      'getMainParameterDetail',
      'getQuickCodesByIds',
      'deleteMainParameters'
    ]);
    serviceSpy.createMainParameter.and.returnValue(of({ data: { id: 'created-id' } }));
    serviceSpy.updateMainParameter.and.returnValue(of({ data: { id: 'updated-id' } }));
    serviceSpy.getMainParameterDetail.and.returnValue(of({ data: { data: {} } }));
    serviceSpy.getQuickCodesByIds.and.returnValue(of({ data: { data: [] } }));
    serviceSpy.deleteMainParameters.and.returnValue(of({ status: 'success' }));

    routerSpy = jasmine.createSpyObj('Router', ['getCurrentNavigation', 'navigateByUrl']);
    utilitySpy = jasmine.createSpyObj('UtilityService', ['showWarn', 'showSuccess', 'showError']);
    translationSpy = jasmine.createSpyObj('TranslationService', ['translate']);
    translationSpy.translate.and.callFake((key: string, fallback?: string) => fallback || key);

    await TestBed.configureTestingModule({
      imports: [MainParameterFormComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              params: {},
              queryParams: {}
            }
          }
        },
        { provide: MainParameterService, useValue: serviceSpy },
        { provide: Router, useValue: routerSpy },
        { provide: UtilityService, useValue: utilitySpy },
        { provide: TranslationService, useValue: translationSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(MainParameterFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create and initialize form with 30 fields', () => {
    expect(component).toBeTruthy();
    expect(component.form).toBeDefined();

    const controls = component.form.controls;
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
  });

  it('should keep parameterCode disabled as server-generated field', () => {
    expect(component.form.get('parameterCode')?.disabled).toBeTrue();
  });

  it('should initialize isActive as true by default', () => {
    expect(component.form.get('isActive')?.value).toBeTrue();
  });

  it('should configure updated Quick Code codeType filters matching requirements', () => {
    expect(component.quickCodeEndpoint).toBe(QUICK_CODE_ENDPOINTS.GET_ALL);
    expect(component.mainParameterPayload.filters.codeType).toBe('MainParameter');
    expect(component.parameterTypePayload.filters.codeType).toBe('ParameterType');
    expect(component.domainPayload.filters.codeType).toBe('DomainType');
    expect(component.apiSourcePayload.filters.codeType).toBe('APISource');
    expect(component.responseTypePayload.filters.codeType).toBe('ResponseType');
    expect(component.servicePayload.filters.codeType).toBe('Service');
    expect(component.sourcePayload.filters.codeType).toBe('Source');
    expect(component.overallGroupingValuePayload.filters.codeType).toBe('GroupType');
    expect(component.specialCommodityValuePayload.filters.codeType).toBe('SpecialCommoditymark');
    expect(component.productCategoryPayload.filters.codeType).toBe('Product Category');
  });

  it('should configure Sub-service endpoint to sub-service master and empty initial payload', () => {
    expect(component.subServiceEndpoint).toBe(SUB_SERVICE_ENDPOINTS.GET_ALL);
    expect(component.subServicePayload).toEqual({});
  });

  it('should update subServicePayload when serviceId changes', () => {
    component.form.get('subServiceId')?.setValue('existing-sub');
    component.form.get('serviceId')?.setValue('qc-service-1');

    expect(component.form.get('subServiceId')?.value).toBeNull();
    expect(component.subServicePayload).toEqual({
      filters: { serviceMasterId: 'qc-service-1' },
      sortBy: 'name',
      sortOrder: 'asc'
    });
  });

  it('should reset subServicePayload when serviceId is cleared', () => {
    component.form.get('serviceId')?.setValue('qc-service-1');
    component.form.get('serviceId')?.setValue(null);

    expect(component.subServicePayload).toEqual({});
  });

  it('should use existing Geo Master endpoints for Country and State', () => {
    expect(component.countryEndpoint).toBe(COUNTRY_ENDPOINTS.GET_ALL);
    expect(component.stateEndpoint).toBe(STATE_ENDPOINTS.GET_ALL);
  });

  it('should mark all controls touched and warn when saving an invalid form', () => {
    component.form.patchValue({
      mainParameterId: null,
      subParameter: '',
      parameterTypeId: null
    });

    component.save(false);

    expect(component.form.touched).toBeTrue();
    expect(utilitySpy.showWarn).toHaveBeenCalled();
    expect(serviceSpy.createMainParameter).not.toHaveBeenCalled();
  });

  it('should call createMainParameter on valid form submission in add mode', () => {
    component.form.patchValue({
      mainParameterId: 'mp-1',
      subParameter: 'Valid Sub Parameter',
      parameterTypeId: 'pt-1',
      country: 'India',
      state: 'All',
      mandatory: true,
      auditTaskApplicable: false,
      dataAnalysisApplicable: false,
      complianceAmendments: false,
      transport: true,
      warehouse: false,
      accessDataFromApi: '0',
      standardMandatory: '0',
      isActive: true
    });

    component.save(false);

    expect(serviceSpy.createMainParameter).toHaveBeenCalledWith(jasmine.objectContaining({
      mainParameterId: 'mp-1',
      subParameter: 'Valid Sub Parameter',
      parameterTypeId: 'pt-1',
      country: 'India',
      state: 'All',
      mandatory: true,
      auditTaskApplicable: false,
      dataAnalysisApplicable: false,
      complianceAmendments: false,
      transport: true,
      warehouse: false,
      accessDataFromApi: '0',
      standardMandatory: '0',
      isActive: true
    }));
    expect(utilitySpy.showSuccess).toHaveBeenCalled();
  });

  it('should unwrap relation objects and populate values directly', () => {
    const apiDetail = {
      id: 'param-123',
      parameterCode: 'ALLDC02181',
      mainParameterId: 'mp-uuid',
      mainParameter: {
        id: 'mp-uuid',
        codeType: 'PARAM_TYPE',
        codeValue: 'REG_COMPLIANCE',
        codeDescription: 'Regulatory Compliance'
      },
      subParameter: 'BSI standards',
      weightage: 10,
      parameterTypeId: 'pt-uuid',
      parameterType: {
        id: 'pt-uuid',
        codeValue: 'ISO_STANDARDS'
      },
      country: 'India',
      state: 'All',
      mandatory: true,
      auditTaskApplicable: false,
      transport: true,
      warehouse: true,
      accessDataFromApi: '0',
      standardMandatory: '0',
      isActive: true
    };

    (component as any).populateForm(apiDetail);

    expect(component.selectedMainParameterData).toEqual({
      id: 'mp-uuid',
      codeValue: 'REG_COMPLIANCE'
    });
    expect(component.selectedParameterTypeData).toEqual({
      id: 'pt-uuid',
      codeValue: 'ISO_STANDARDS'
    });
    expect(component.selectedCountryData).toEqual({ name: 'India' });
    expect(component.selectedStateData).toEqual({ name: 'All' });
    expect(component.form.get('country')?.value).toBe('India');
    expect(component.form.get('state')?.value).toBe('All');
    expect(component.form.get('mandatory')?.value).toBeTrue();
    expect(component.form.get('auditTaskApplicable')?.value).toBeFalse();
    expect(component.form.get('transport')?.value).toBeTrue();
    expect(component.form.get('warehouse')?.value).toBeTrue();
    expect(component.form.get('accessDataFromApi')?.value).toBe('0');
    expect(component.form.get('standardMandatory')?.value).toBe('0');
    expect(component.form.get('isActive')?.value).toBeTrue();
  });

  it('should resolve edit navigation state, switch mode, and trigger loadDetail', () => {
    serviceSpy.getMainParameterDetail.and.returnValue(
      of({ data: { data: { id: 'edit-123', subParameter: 'Existing Parameter' } } })
    );
    (component as any).navigationInfo = {
      initialValue: { id: 'edit-123', subParameter: 'Existing Parameter' }
    };

    (component as any).resolveNavigationState();

    expect(component.isAddMode).toBeFalse();
    expect(component.recordId).toBe('edit-123');
    expect(serviceSpy.getMainParameterDetail).toHaveBeenCalledWith('edit-123');
    expect(component.form.get('subParameter')?.value).toBe('Existing Parameter');
  });

  it('should resolve viewOnly navigation state, disable form, and mark view mode', () => {
    serviceSpy.getMainParameterDetail.and.returnValue(
      of({ data: { data: { id: 'view-456', subParameter: 'Readonly Parameter' } } })
    );
    (component as any).navigationInfo = {
      initialValue: { id: 'view-456', subParameter: 'Readonly Parameter' },
      viewOnly: true
    };

    (component as any).resolveNavigationState();

    expect(component.viewOnly).toBeTrue();
    expect(component.isAddMode).toBeFalse();
    expect(component.recordId).toBe('view-456');
    expect(component.form.disabled).toBeTrue();
    expect(component.form.get('subParameter')?.value).toBe('Readonly Parameter');
  });
});
