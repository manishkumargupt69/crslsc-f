import { ApiClientService } from '@/core/api/api-client.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { NotificationService, TranslatePipe, TranslationService } from '@/core/i18n';
import { CommonFunctionService } from '@/core/services/common-function.service';
import { SessionStore } from '@/core/session';
import { CompanyListComponent } from './company-list.component';
import { CompanyItem } from '../company.models';
import { CompanyService } from '../company.service';

describe('CompanyListComponent', () => {
  let component: CompanyListComponent;
  let fixture: ComponentFixture<CompanyListComponent>;
  let companyServiceMock: {
    getCompanies: ReturnType<typeof vi.fn>;
    deleteCompanies: ReturnType<typeof vi.fn>;
  };
  let confirmationServiceMock: {
    confirm: ReturnType<typeof vi.fn>;
  };
  let messageServiceMock: {
    add: ReturnType<typeof vi.fn>;
  };
  let commonFunctionServiceMock: {
    canEditByClientId: ReturnType<typeof vi.fn>;
  };

  const mockCompany: CompanyItem = {
    id: 'c-1',
    name: 'Acme Logistics',
    legalName: 'Acme Pvt Ltd',
    phone: '9876543210',
    email: 'acme@test.com',
    address1: '123 Main St',
    isActive: true,
    clientId: 123,
  };

  beforeEach(async () => {
    companyServiceMock = {
      getCompanies: vi.fn().mockReturnValue(
        of({
          status: 'success',
          data: {
            data: [mockCompany],
            totalRecords: 1,
            page: 1,
            limit: 25,
          },
        }),
      ),
      deleteCompanies: vi.fn().mockReturnValue(of({ status: 'success', message: 'Deleted' })),
    };

    confirmationServiceMock = {
      confirm: vi.fn((opts: any) => opts.accept?.()),
    };

    messageServiceMock = {
      add: vi.fn(),
    };

    commonFunctionServiceMock = {
      canEditByClientId: vi.fn().mockReturnValue(true),
    };

    await TestBed.configureTestingModule({
      imports: [CompanyListComponent],
      providers: [
        { provide: ApiClientService, useValue: { post: vi.fn().mockReturnValue(of({ data: [] })) } },
        provideRouter([]),
        SessionStore,
        TranslationService,
        { provide: CompanyService, useValue: companyServiceMock },
        { provide: ConfirmationService, useValue: confirmationServiceMock },
        { provide: MessageService, useValue: messageServiceMock },
        { provide: CommonFunctionService, useValue: commonFunctionServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CompanyListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load company records on init', () => {
    expect(companyServiceMock.getCompanies).toHaveBeenCalled();
    expect(component.rowData().length).toBe(1);
    expect(component.totalRecords()).toBe(1);
  });

  it('should reload data on search', () => {
    component.onSearch('Acme');
    expect(companyServiceMock.getCompanies).toHaveBeenCalledWith(
      expect.objectContaining({ search: 'Acme', page: 1 }),
    );
  });

  it('should prompt confirmation and delete company', () => {
    component.onDelete(mockCompany);

    expect(confirmationServiceMock.confirm).toHaveBeenCalled();
    expect(companyServiceMock.deleteCompanies).toHaveBeenCalledWith(['c-1']);
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
  });

  it('should navigate to form on onAdd() with mode add and info extras', () => {
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate');

    component.onAdd();

    expect(navigateSpy).toHaveBeenCalledWith(
      ['/masters/global/company/form'],
      expect.objectContaining({
        state: expect.objectContaining({ mode: 'add' }),
        info: expect.objectContaining({ master: 'company', mode: 'add' }),
      }),
    );
  });

  it('should navigate to form on onEdit() when row is provided or selected', () => {
    const navigateSpy = vi.spyOn((component as any).router, 'navigate');

    component.onEdit(mockCompany);

    expect(navigateSpy).toHaveBeenCalledWith(
      ['/masters/global/company/form', 'c-1'],
      expect.objectContaining({
        state: expect.objectContaining({ mode: 'edit', initialValue: mockCompany }),
        info: expect.objectContaining({ master: 'company', mode: 'edit', initialValue: mockCompany }),
      }),
    );
  });

  it('should navigate to form on onView() when row is provided', () => {
    const navigateSpy = vi.spyOn((component as any).router, 'navigate');

    component.onView(mockCompany);

    expect(navigateSpy).toHaveBeenCalledWith(
      ['/masters/global/company/form', 'c-1'],
      expect.objectContaining({
        state: expect.objectContaining({ mode: 'view', viewOnly: true }),
        info: expect.objectContaining({ master: 'company', mode: 'view', viewOnly: true }),
      }),
    );
  });

  it('should show warning toast if onEdit is called without row or selection', () => {
    component.selectedRow.set(null);
    component.onEdit(null);

    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'warn', detail: 'Please select a company to edit.' }),
    );
  });

  it('should prevent editing and show warning when canEditByClientId returns false', () => {
    commonFunctionServiceMock.canEditByClientId.mockReturnValue(false);
    const navigateSpy = vi.spyOn((component as any).router, 'navigate');

    component.onEdit(mockCompany);

    expect(navigateSpy).not.toHaveBeenCalled();
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'warn',
        detail: 'You are not allowed to edit records of another client.',
      }),
    );
  });
});
