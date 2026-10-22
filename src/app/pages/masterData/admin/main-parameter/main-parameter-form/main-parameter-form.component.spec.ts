import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, ActivatedRoute } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { MainParameterFormComponent } from './main-parameter-form.component';
import { MainParameterService } from '../services/main-parameter.service';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { QUICK_CODE_ENDPOINTS, COUNTRY_ENDPOINTS, STATE_ENDPOINTS, SERVICE_ENDPOINTS, SUB_SERVICE_ENDPOINTS } from '@/apiEndPoint';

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
      'deleteMainParameters',
      'getCountry',
      'getState'
    ]);
    serviceSpy.createMainParameter.and.returnValue(of({ data: { id: 'created-id' } }));
    serviceSpy.updateMainParameter.and.returnValue(of({ data: { id: 'updated-id' } }));
    serviceSpy.getMainParameterDetail.and.returnValue(of({ data: { data: {} } }));
    serviceSpy.getQuickCodesByIds.and.returnValue(of({ data: { data: [] } }));
    serviceSpy.deleteMainParameters.and.returnValue(of({ status: 'success' }));
    serviceSpy.getCountry.and.returnValue(of({ data: { data: [] } }));
    serviceSpy.getState.and.returnValue(of({ data: { data: [] } }));

    routerSpy = jasmine.createSpyObj('Router', ['getCurrentNavigation', 'navigateByUrl']);
    utilitySpy = jasmine.createSpyObj('UtilityService', ['showWarn', 'showSuccess', 'showError', 'showInfo']);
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

  it('should create and initialize form with 31 fields', () => {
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
    expect(controls['responseOptions']).toBeDefined();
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

  it('should initialize default form selections according to requirements', () => {
    expect(component.form.get('mandatory')?.value).toBeTrue();
    expect(component.form.get('auditTaskApplicable')?.value).toBeFalse();
    expect(component.form.get('dataAnalysisApplicable')?.value).toBeFalse();
    expect(component.form.get('complianceAmendments')?.value).toBeFalse();
    expect(component.form.get('transport')?.value).toBeTrue();
    expect(component.form.get('warehouse')?.value).toBeTrue();
    expect(component.form.get('isActive')?.value).toBeFalse();
    expect(component.form.get('accessDataFromApi')?.value).toBeFalse();
    expect(component.form.get('standardMandatory')?.value).toBeFalse();
  });

  it('should configure updated Quick Code codeType filters matching requirements', () => {
    expect(component.quickCodeEndpoint).toBe(QUICK_CODE_ENDPOINTS.GET_ALL);
    expect(component.mainParameterPayload.filters.codeType).toBe('MainParameter');
    expect(component.parameterTypePayload.filters.codeType).toBe('ParameterType');
    expect(component.domainPayload.filters.codeType).toBe('DomainType');
    expect(component.apiSourcePayload.filters.codeType).toBe('APISource');
    expect(component.responseTypePayload.filters.codeType).toBe('ResponseType');
    expect(component.sourcePayload.filters.codeType).toBe('Source');
    expect(component.overallGroupingValuePayload.filters.codeType).toBe('GroupType');
    expect(component.specialCommodityValuePayload.filters.codeType).toBe('SpecialCommoditymark');
    expect(component.productCategoryPayload.filters.codeType).toBe('Product Category');
  });

  it('should configure Service and Sub-service endpoints and payloads matching Shipper form', () => {
    expect(component.serviceEndpoint).toBe(SERVICE_ENDPOINTS.GET_ALL);
    expect(component.servicePayload).toEqual({
      include: { serviceName: true },
      sortBy: 'nameCode',
      sortOrder: 'asc'
    });
    expect(component.subServiceEndpoint).toBe(SUB_SERVICE_ENDPOINTS.GET_ALL);
    expect(component.subServicePayload).toEqual({
      filters: {},
      sortBy: 'name',
      sortOrder: 'asc'
    });
  });

  it('should update subServicePayload dynamically when serviceId changes', () => {
    component.form.get('serviceId')?.setValue('service-master-1');
    expect(component.subServicePayload).toEqual({
      filters: { serviceMasterId: 'service-master-1' },
      sortBy: 'name',
      sortOrder: 'asc'
    });
  });

  it('should reset subServiceId and selectedSubServiceData when service changes', () => {
    component.form.get('serviceId')?.setValue('service-1');
    component.form.get('subServiceId')?.setValue('sub-1');
    component.selectedSubServiceData = { id: 'sub-1', name: 'Sub 1' };

    component.onServiceValueChange('service-2');
    expect(component.form.get('subServiceId')?.value).toBeNull();
    expect(component.selectedSubServiceData).toBeNull();

    component.form.get('subServiceId')?.setValue('sub-2');
    component.selectedSubServiceData = { id: 'sub-2', name: 'Sub 2' };
    component.onServiceSelect({ id: 'service-3', nameCode: 'S3' });
    expect(component.form.get('subServiceId')?.value).toBeNull();
    expect(component.selectedSubServiceData).toBeNull();
  });

  it('should transform service response records properly', () => {
    const rawRes = {
      data: {
        data: [
          { id: '1', serviceName: { codeValue: 'Express Air' } },
          { id: '2', nameCode: 'Road FTL' }
        ]
      }
    };
    const transformed = component.serviceResponseTransform(rawRes);
    expect(transformed.length).toBe(2);
    expect(transformed[0].displayName).toBe('Express Air');
    expect(transformed[1].displayName).toBe('Road FTL');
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

  it('should call createMainParameter on valid form submission in add mode without isActive and with booleans and IDs', () => {
    component.form.patchValue({
      mainParameterId: 'mp-1',
      subParameter: 'Valid Sub Parameter',
      parameterTypeId: 'pt-1',
      country: 'country-uuid-1',
      state: 'state-uuid-1',
      mandatory: true,
      auditTaskApplicable: false,
      dataAnalysisApplicable: false,
      complianceAmendments: false,
      transport: true,
      warehouse: false,
      accessDataFromApi: false,
      standardMandatory: false,
      responseOptions: ['Option A', 'Option B'],
      isActive: true
    });

    component.save(false);

    expect(serviceSpy.createMainParameter).toHaveBeenCalledWith(jasmine.objectContaining({
      mainParameterId: 'mp-1',
      subParameter: 'Valid Sub Parameter',
      parameterTypeId: 'pt-1',
      country: 'country-uuid-1',
      state: 'state-uuid-1',
      mandatory: true,
      auditTaskApplicable: false,
      dataAnalysisApplicable: false,
      complianceAmendments: false,
      transport: true,
      warehouse: false,
      accessDataFromApi: false,
      standardMandatory: false,
      responseOptions: ['Option A', 'Option B']
    }));
    const payload = serviceSpy.createMainParameter.calls.mostRecent().args[0];
    expect(payload.isActive).toBeUndefined();
    expect(payload.responseOptions).toEqual(['Option A', 'Option B']);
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
      country: 'country-uuid-1',
      state: 'state-uuid-1',
      countryName: 'India',
      stateName: 'Haryana',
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
    expect(component.selectedCountryData).toEqual({ id: 'country-uuid-1', nameCode: 'India', name: 'India', displayName: 'India' });
    expect(component.selectedStateData).toEqual({ id: 'state-uuid-1', nameCode: 'Haryana', name: 'Haryana', displayName: 'Haryana' });
    expect(component.form.get('country')?.value).toBe('country-uuid-1');
    expect(component.form.get('state')?.value).toBe('state-uuid-1');
    expect(component.form.get('mandatory')?.value).toBeTrue();
    expect(component.form.get('auditTaskApplicable')?.value).toBeFalse();
    expect(component.form.get('transport')?.value).toBeTrue();
    expect(component.form.get('warehouse')?.value).toBeTrue();
    expect(component.form.get('accessDataFromApi')?.value).toBeFalse();
    expect(component.form.get('standardMandatory')?.value).toBeFalse();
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

  it('should add a response option when addResponseOption is called', () => {
    component.newResponseOptionControl.setValue('Option 1');
    component.addResponseOption();
    expect(component.responseOptionsList).toEqual(['Option 1']);
    expect(component.newResponseOptionControl.value).toBe('');
  });

  it('should prevent duplicate response options and show warning', () => {
    component.newResponseOptionControl.setValue('Option 1');
    component.addResponseOption();
    component.newResponseOptionControl.setValue('Option 1');
    component.addResponseOption();
    expect(component.responseOptionsList).toEqual(['Option 1']);
    expect(utilitySpy.showWarn).toHaveBeenCalled();
  });

  it('should remove a response option by index', () => {
    component.newResponseOptionControl.setValue('Option 1');
    component.addResponseOption();
    component.newResponseOptionControl.setValue('Option 2');
    component.addResponseOption();
    expect(component.responseOptionsList).toEqual(['Option 1', 'Option 2']);
    component.removeResponseOption(0);
    expect(component.responseOptionsList).toEqual(['Option 2']);
  });

  it('should set single selected response type on option select', () => {
    const opt = { id: 'rt-1', codeValue: 'Multiple Choice' };
    component.onResponseTypeSelect(opt);
    expect(component.selectedResponseTypeData).toEqual(opt);
  });

  it('should hide response options and clear list when response type is Descriptive', () => {
    component.form.get('responseTypeId')?.setValue('rt-desc');
    component.newResponseOptionControl.setValue('Option A');
    component.addResponseOption();
    expect(component.responseOptionsList).toEqual(['Option A']);

    component.onResponseTypeSelect({ id: 'rt-desc', codeValue: 'Descriptive' });
    expect(component.isDescriptiveResponseType).toBeTrue();
    expect(component.showResponseOptions).toBeFalse();
    expect(component.responseOptionsList).toEqual([]);
  });

  it('should show response options when response type is not Descriptive', () => {
    component.form.get('responseTypeId')?.setValue('rt-single');
    component.onResponseTypeSelect({ id: 'rt-single', codeValue: 'Single Choice' });
    expect(component.isDescriptiveResponseType).toBeFalse();
    expect(component.showResponseOptions).toBeTrue();
  });

  it('should resolve country and state names asynchronously when payload contains only UUIDs', () => {
    serviceSpy.getCountry.and.returnValue(of({ data: { data: [{ id: 'c-uuid-99', nameCode: 'India', name: 'India' }] } }));
    serviceSpy.getState.and.returnValue(of({ data: { data: [{ id: 's-uuid-99', nameCode: 'Haryana', name: 'Haryana' }] } }));

    (component as any).populateForm({
      country: 'c-uuid-99',
      state: 's-uuid-99'
    });

    expect(serviceSpy.getCountry).toHaveBeenCalled();
    expect(serviceSpy.getState).toHaveBeenCalled();
    expect(component.selectedCountryData).toEqual({ id: 'c-uuid-99', nameCode: 'India', name: 'India', displayName: 'India' });
    expect(component.selectedStateData).toEqual({ id: 's-uuid-99', nameCode: 'Haryana', name: 'Haryana', displayName: 'Haryana' });
  });

  it('should restore loaded data on reset in edit mode', () => {
    component.isAddMode = false;
    component.recordId = 'edit-123';
    (component as any).initialLoadedData = {
      subParameter: 'Original SubParameter',
      mandatory: true
    };

    component.form.get('subParameter')?.setValue('Modified SubParameter');
    component.onReset();

    expect(component.form.get('subParameter')?.value).toBe('Original SubParameter');
    expect(utilitySpy.showInfo).toHaveBeenCalled();
  });

  it('should not allow deletion from form component', () => {
    expect(component.canDelete).toBeFalse();
  });
});
