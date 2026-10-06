import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { QuickCodesListComponent } from './quick-codes-list.component';
import { QuickCodeItem } from '../quick-codes.models';
import { QuickCodeService } from '../quick-codes.service';
import { RoleService } from '@pages/masters/roles/role.service';

describe('QuickCodesListComponent', () => {
  let fixture: ComponentFixture<QuickCodesListComponent>;
  let component: QuickCodesListComponent;
  let quickCodeServiceMock: {
    getQuickCodes: ReturnType<typeof vi.fn>;
    deleteQuickCode: ReturnType<typeof vi.fn>;
    upsertAlias: ReturnType<typeof vi.fn>;
  };
  let routerMock: {
    navigate: ReturnType<typeof vi.fn>;
  };
  let confirmationServiceMock: {
    confirm: ReturnType<typeof vi.fn>;
  };
  let messageServiceMock: {
    add: ReturnType<typeof vi.fn>;
  };

  const mockItems: QuickCodeItem[] = [
    {
      id: 'qc-1',
      codeType: 'PAYMENT_MODE',
      codeValue: 'CASH',
      description: 'Cash payment',
      isActive: true,
      sortOrder: 1,
    },
    {
      id: 'qc-2',
      codeType: 'PAYMENT_MODE',
      codeValue: 'CARD',
      description: 'Card payment',
      isActive: true,
      sortOrder: 2,
    },
  ];

  beforeEach(async () => {
    quickCodeServiceMock = {
      getQuickCodes: vi.fn().mockReturnValue(
        of({ items: mockItems, totalRecords: 2, page: 1, pageSize: 10 }),
      ),
      deleteQuickCode: vi.fn().mockReturnValue(of(undefined)),
      upsertAlias: vi.fn().mockReturnValue(of({ message: 'Success' })),
    };
    routerMock = {
      navigate: vi.fn().mockResolvedValue(true),
    };
    confirmationServiceMock = {
      confirm: vi.fn(),
    };
    messageServiceMock = {
      add: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [QuickCodesListComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        SessionStore,
        TranslationService,
        { provide: QuickCodeService, useValue: quickCodeServiceMock },
        {
          provide: RoleService,
          useValue: {
            getRoles: vi.fn().mockReturnValue(of({ items: [{ id: 'r-1', roleName: 'Admin' }], totalRecords: 1 })),
          },
        },
        { provide: Router, useValue: routerMock },
        { provide: ConfirmationService, useValue: confirmationServiceMock },
        { provide: MessageService, useValue: messageServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(QuickCodesListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize and load quick codes on init', () => {
    expect(component).toBeTruthy();
    expect(quickCodeServiceMock.getQuickCodes).toHaveBeenCalled();
    expect(component.rowData().length).toBe(2);
    expect(component.totalRecords()).toBe(2);
    expect(component.loading()).toBe(false);
  });

  it('should update search term and reload data on search', () => {
    component.onSearch('CASH');
    expect(component.currentSearch()).toBe('CASH');
    expect(component.currentPage()).toBe(1);
    expect(quickCodeServiceMock.getQuickCodes).toHaveBeenCalledWith(
      expect.objectContaining({ search: 'CASH' }),
    );
  });

  it('should navigate to form with add mode on onAdd()', () => {
    component.onAdd();
    expect(routerMock.navigate).toHaveBeenCalledWith(['/masters/quick-codes/form'], {
      state: {
        mode: 'add',
        returnUrl: '/masters/quick-codes',
        initialValue: null,
      },
    });
  });

  it('should navigate to form with view mode on onRowActionClick(view)', () => {
    component.onRowActionClick({
      action: 'view',
      data: mockItems[0],
    });
    expect(routerMock.navigate).toHaveBeenCalledWith(['/masters/quick-codes/form'], {
      state: {
        mode: 'view',
        returnUrl: '/masters/quick-codes',
        initialValue: mockItems[0],
        viewOnly: true,
        id: 'qc-1',
      },
    });
  });

  it('should navigate to form with edit mode on onRowActionClick(edit)', () => {
    component.onRowActionClick({
      action: 'edit',
      data: mockItems[1],
    });
    expect(routerMock.navigate).toHaveBeenCalledWith(['/masters/quick-codes/form'], {
      state: {
        mode: 'edit',
        returnUrl: '/masters/quick-codes',
        initialValue: mockItems[1],
        id: 'qc-2',
      },
    });
  });

  it('should prompt confirmation and delete record on onRowActionClick(delete)', () => {
    component.onRowActionClick({
      action: 'delete',
      data: mockItems[0],
    });
    expect(confirmationServiceMock.confirm).toHaveBeenCalled();

    // Trigger accept callback
    const confirmConfig = confirmationServiceMock.confirm.mock.calls[0][0];
    confirmConfig.accept();

    expect(quickCodeServiceMock.deleteQuickCode).toHaveBeenCalledWith('qc-1');
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
  });

  it('should navigate to form with code-type schema on onCustomActionClick(addCodeType)', () => {
    component.onCustomActionClick({
      action: { id: 'addCodeType', label: 'Add CodeType', icon: 'pi pi-plus' },
      row: null,
    });
    expect(routerMock.navigate).toHaveBeenCalledWith(['/masters/quick-codes/form'], {
      state: {
        mode: 'add',
        master: 'codeType',
        schemaKey: 'code-type',
        returnUrl: '/masters/quick-codes',
        initialValue: null,
      },
    });
  });

  it('should show warning if alias clicked without selecting a row', () => {
    component.selectedRow.set(null);
    component.onCustomActionClick({
      action: { id: 'alias', label: 'Alias', icon: 'pi pi-user' },
      row: null,
    });
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'warn' }),
    );
    expect(component.showAliasDialog()).toBe(false);
  });

  it('should open alias dialog when row is selected or passed', () => {
    component.onCustomActionClick({
      action: { id: 'alias', label: 'Alias', icon: 'pi pi-user' },
      row: mockItems[0],
    });
    expect(component.showAliasDialog()).toBe(true);
    expect(component.selectedQuickCode()?.id).toBe('qc-1');
    expect(component.aliasForm.get('aliasName')?.value).toBe('Cash payment');
  });

  it('should submit alias update when form is valid', () => {
    component.selectedQuickCode.set(mockItems[0]);
    component.aliasForm.patchValue({
      roleIds: ['role-1'],
      aliasName: 'Cash Alias',
    });

    component.submitAliasUpdate();

    expect(quickCodeServiceMock.upsertAlias).toHaveBeenCalledWith({
      generalCodeId: 'qc-1',
      roleIds: ['role-1'],
      aliasName: 'Cash Alias',
    });
    expect(component.showAliasDialog()).toBe(false);
  });
});
