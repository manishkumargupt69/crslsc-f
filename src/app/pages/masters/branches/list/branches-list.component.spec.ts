import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { BranchesListComponent } from './branches-list.component';
import { BranchService } from '../branches.service';

describe('BranchesListComponent', () => {
  let fixture: ComponentFixture<BranchesListComponent>;
  let component: BranchesListComponent;
  let branchServiceMock: {
    getBranches: ReturnType<typeof vi.fn>;
    deleteBranch: ReturnType<typeof vi.fn>;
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

  beforeEach(async () => {
    branchServiceMock = {
      getBranches: vi.fn().mockReturnValue(
        of({
          items: [
            {
              id: 'br-1',
              branchCode: 'BR-DEL-01',
              branchName: 'Delhi Central Hub',
              branchType: 'Hub',
              phone: '+91 11 2345 6789',
              email: 'delhi.hub@clsrc.com',
              city: 'New Delhi',
              isActive: true,
            },
          ],
          totalRecords: 1,
          page: 1,
          pageSize: 10,
        }),
      ),
      deleteBranch: vi.fn().mockReturnValue(of(true)),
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
      imports: [BranchesListComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        SessionStore,
        TranslationService,
        { provide: BranchService, useValue: branchServiceMock },
        { provide: Router, useValue: routerMock },
        { provide: ConfirmationService, useValue: confirmationServiceMock },
        { provide: MessageService, useValue: messageServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BranchesListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize and load branches', () => {
    expect(component).toBeTruthy();
    expect(branchServiceMock.getBranches).toHaveBeenCalled();
    expect(component.rowData().length).toBe(1);
    expect(component.totalRecords()).toBe(1);
  });

  it('should navigate to form on Add', () => {
    component.onAdd();
    expect(routerMock.navigate).toHaveBeenCalledWith(
      ['/masters/global/branch/form'],
      expect.objectContaining({
        state: expect.objectContaining({
          mode: 'add',
          returnUrl: '/masters/global/branch',
        }),
      }),
    );
  });

  it('should navigate to form on Edit row action', () => {
    component.onRowAction({
      action: 'edit',
      data: {
        id: 'br-1',
        branchCode: 'BR-DEL-01',
        branchName: 'Delhi Central Hub',
      },
    });
    expect(routerMock.navigate).toHaveBeenCalledWith(
      ['/masters/global/branch/form', 'br-1'],
      expect.objectContaining({
        state: expect.objectContaining({
          mode: 'edit',
          id: 'br-1',
          returnUrl: '/masters/global/branch',
        }),
      }),
    );
  });

  it('should update search and reload branches', () => {
    component.onSearchChange('Mumbai');
    expect(component.currentSearch()).toBe('Mumbai');
    expect(component.currentPage()).toBe(1);
    expect(branchServiceMock.getBranches).toHaveBeenCalledTimes(2);
  });
});
