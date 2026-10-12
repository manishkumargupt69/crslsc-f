import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { MainParameterFormComponent } from './main-parameter-form.component';
import { MainParameterService } from '../services/main-parameter.service';
import { UtilityService } from '@/layout/service/utility.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { QUICK_CODE_ENDPOINTS, COUNTRY_ENDPOINTS, STATE_ENDPOINTS } from '@/apiEndPoint';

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
      'getMainParameterDetail'
    ]);
    serviceSpy.createMainParameter.and.returnValue(of({ data: { id: 'created-id' } }));
    serviceSpy.updateMainParameter.and.returnValue(of({ data: { id: 'updated-id' } }));
    serviceSpy.getMainParameterDetail.and.returnValue(of({ data: { data: {} } }));

    routerSpy = jasmine.createSpyObj('Router', ['getCurrentNavigation', 'navigateByUrl']);
    utilitySpy = jasmine.createSpyObj('UtilityService', ['showWarn', 'showSuccess', 'showError']);
    translationSpy = jasmine.createSpyObj('TranslationService', ['translate']);
    translationSpy.translate.and.callFake((key: string, fallback?: string) => fallback || key);

    await TestBed.configureTestingModule({
      imports: [MainParameterFormComponent],
      providers: [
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
    expect(controls['countryId']).toBeDefined();
    expect(controls['stateId']).toBeDefined();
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
    expect(controls['activeStatus']).toBeDefined();
  });

  it('should keep parameterCode disabled as server-generated field', () => {
    expect(component.form.get('parameterCode')?.disabled).toBeTrue();
  });

  it('should keep activeStatus disabled pending backend codeType contract', () => {
    expect(component.form.get('activeStatus')?.disabled).toBeTrue();
  });

  it('should configure exact 11 Quick Code codeType filters matching the workbook', () => {
    expect(component.quickCodeEndpoint).toBe(QUICK_CODE_ENDPOINTS.GET_ALL);
    expect(component.mainParameterPayload.filters.codeType).toBe('Main Parameter');
    expect(component.parameterTypePayload.filters.codeType).toBe('Parameter Type');
    expect(component.domainPayload.filters.codeType).toBe('Domain');
    expect(component.apiSourcePayload.filters.codeType).toBe('Api Source');
    expect(component.responseTypePayload.filters.codeType).toBe('Response Type');
    expect(component.servicePayload.filters.codeType).toBe('Service');
    expect(component.subServicePayload.filters.codeType).toBe('Sub Service');
    expect(component.sourcePayload.filters.codeType).toBe('Source');
    expect(component.overallGroupingValuePayload.filters.codeType).toBe('Overall Grouping Value');
    expect(component.specialCommodityValuePayload.filters.codeType).toBe('Special Commodity Value');
    expect(component.productCategoryPayload.filters.codeType).toBe('Product Category');
  });

  it('should use existing Geo Master endpoints for Country and State', () => {
    expect(component.countryEndpoint).toBe(COUNTRY_ENDPOINTS.GET_ALL);
    expect(component.stateEndpoint).toBe(STATE_ENDPOINTS.GET_ALL);
  });

  it('should update statePayload and clear stateId when country changes', () => {
    component.form.patchValue({ stateId: 'state-old' });
    component.form.patchValue({ countryId: 'country-ind' });

    expect(component.statePayload.filters).toEqual({ countryId: 'country-ind' });
    expect(component.form.get('stateId')?.value).toBeNull();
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
      mandatory: 'Yes',
      auditTaskApplicable: 'No',
      dataAnalysisApplicable: 'No',
      complianceAmendments: 'No',
      transport: 'Yes',
      warehouse: 'No',
      accessDataFromApi: 'Yes',
      standardMandatory: 'Standard'
    });

    component.save(false);

    expect(serviceSpy.createMainParameter).toHaveBeenCalled();
    expect(utilitySpy.showSuccess).toHaveBeenCalled();
  });
});
