import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { ConfirmationService } from 'primeng/api';
import { MainParameterComponent } from './main-parameter.component';
import { MainParameterService } from './services/main-parameter.service';
import { UtilityService } from '@/layout/service/utility.service';
import { RoleManagementService } from '@/shared/services/role-management.service';
import { CommonFunctionService } from '@/shared/services/common-function.service';
import { TranslationService } from '@/core/i18n/translation.service';
import { ActivatedRoute } from '@angular/router';

describe('MainParameterComponent', () => {
  let component: MainParameterComponent;
  let fixture: ComponentFixture<MainParameterComponent>;
  let serviceSpy: jasmine.SpyObj<MainParameterService>;
  let routerSpy: jasmine.SpyObj<Router>;
  let utilitySpy: jasmine.SpyObj<UtilityService>;
  let confirmationSpy: jasmine.SpyObj<ConfirmationService>;
  let roleSpy: jasmine.SpyObj<RoleManagementService>;
  let commonFnSpy: jasmine.SpyObj<CommonFunctionService>;
  let translationSpy: jasmine.SpyObj<TranslationService>;

  beforeEach(async () => {
    serviceSpy = jasmine.createSpyObj('MainParameterService', ['getMainParameters', 'deleteMainParameters']);
    serviceSpy.getMainParameters.and.returnValue(of({ data: { data: [], totalRecords: 0 } }));
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    utilitySpy = jasmine.createSpyObj('UtilityService', ['showWarn', 'showSuccess', 'showError']);
    confirmationSpy = jasmine.createSpyObj('ConfirmationService', ['confirm']);
    roleSpy = jasmine.createSpyObj('RoleManagementService', ['getPermissionsForComponent']);
    roleSpy.getPermissionsForComponent.and.returnValue(['read', 'write', 'delete']);
    commonFnSpy = jasmine.createSpyObj('CommonFunctionService', ['canEditByClientId']);
    commonFnSpy.canEditByClientId.and.returnValue(true);
    translationSpy = jasmine.createSpyObj('TranslationService', ['translate']);
    translationSpy.translate.and.callFake((key: string, fallback?: string) => fallback || key);

    await TestBed.configureTestingModule({
      imports: [MainParameterComponent],
      providers: [
        { provide: MainParameterService, useValue: serviceSpy },
        { provide: Router, useValue: routerSpy },
        { provide: UtilityService, useValue: utilitySpy },
        { provide: ConfirmationService, useValue: confirmationSpy },
        { provide: RoleManagementService, useValue: roleSpy },
        { provide: CommonFunctionService, useValue: commonFnSpy },
        { provide: TranslationService, useValue: translationSpy },
        { provide: ActivatedRoute, useValue: { queryParams: of({}) } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(MainParameterComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should navigate to add form with empty initialValue', () => {
    component.addData();
    expect(routerSpy.navigate).toHaveBeenCalledWith(
      ['/masterData/admin/main-parameter/main-parameter-form'],
      jasmine.objectContaining({
        info: jasmine.objectContaining({
          master: 'mainParameter',
          initialValue: {}
        })
      })
    );
  });

  it('should navigate to edit form with row initialValue', () => {
    const row = { id: 'item-1', subParameter: 'Sub Item' };
    component.editData(row);
    expect(routerSpy.navigate).toHaveBeenCalledWith(
      ['/masterData/admin/main-parameter/main-parameter-form'],
      jasmine.objectContaining({
        info: jasmine.objectContaining({
          master: 'mainParameter',
          initialValue: row
        })
      })
    );
  });

  it('should navigate to view form with viewOnly flag', () => {
    const row = { id: 'item-2', subParameter: 'View Item' };
    component.viewData(row);
    expect(routerSpy.navigate).toHaveBeenCalledWith(
      ['/masterData/admin/main-parameter/main-parameter-form'],
      jasmine.objectContaining({
        info: jasmine.objectContaining({
          master: 'mainParameter',
          initialValue: row,
          viewOnly: true
        })
      })
    );
  });

  it('should prompt confirmation and call delete service when accepted', () => {
    confirmationSpy.confirm.and.callFake((options: any) => {
      options.accept();
      return confirmationSpy;
    });
    serviceSpy.deleteMainParameters.and.returnValue(of({ status: 'success' }));

    component.confirmDelete(['id-1', 'id-2']);
    expect(confirmationSpy.confirm).toHaveBeenCalled();
    expect(serviceSpy.deleteMainParameters).toHaveBeenCalledWith(['id-1', 'id-2']);
  });
});
