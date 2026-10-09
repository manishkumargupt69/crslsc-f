import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { TranslationService } from '@/core/i18n';
import { SessionStore } from '@/core/session';
import { UsersListComponent } from './users-list.component';
import { UsersService } from './users.service';

describe('UsersListComponent', () => {
  let fixture: ComponentFixture<UsersListComponent>;
  let component: UsersListComponent;
  let usersServiceMock: {
    getUsers: ReturnType<typeof vi.fn>;
    deleteUser: ReturnType<typeof vi.fn>;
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
    usersServiceMock = {
      getUsers: vi.fn().mockReturnValue(
        of({
          items: [
            {
              id: 'usr-1',
              username: 'admin',
              fullName: 'Alex Taylor',
              email: 'admin@clsrc.com',
              role: 'Administrator',
              branch: 'Delhi Central Hub',
              isActive: true,
            },
            {
              id: 'usr-2',
              username: 'vikram.singh',
              fullName: 'Vikram Singh',
              email: 'vikram@clsrc.com',
              role: 'Branch Logistics Manager',
              branch: 'Mumbai Port Operations',
              isActive: true,
            },
          ],
          totalRecords: 2,
          page: 1,
          pageSize: 10,
        }),
      ),
      deleteUser: vi.fn().mockReturnValue(of(true)),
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
      imports: [UsersListComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        SessionStore,
        TranslationService,
        { provide: UsersService, useValue: usersServiceMock },
        { provide: Router, useValue: routerMock },
        { provide: ConfirmationService, useValue: confirmationServiceMock },
        { provide: MessageService, useValue: messageServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UsersListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize and load users', () => {
    expect(component).toBeTruthy();
    expect(usersServiceMock.getUsers).toHaveBeenCalled();
    expect(component.rowData().length).toBe(2);
    expect(component.totalRecords()).toBe(2);
  });

  it('should navigate to form on Add', () => {
    component.onAdd();
    expect(routerMock.navigate).toHaveBeenCalledWith(
      ['/settings/users/form'],
      expect.objectContaining({
        state: expect.objectContaining({
          info: expect.objectContaining({
            master: 'user',
            mode: 'add',
            returnUrl: '/settings/users',
          }),
        }),
      }),
    );
  });

  it('should navigate to form on Edit row action', () => {
    component.onRowAction({
      action: 'edit',
      data: {
        id: 'usr-2',
        username: 'vikram.singh',
        fullName: 'Vikram Singh',
      },
    });
    expect(routerMock.navigate).toHaveBeenCalledWith(
      ['/settings/users/form', 'usr-2'],
      expect.objectContaining({
        queryParams: { mode: 'edit' },
        state: expect.objectContaining({
          info: expect.objectContaining({
            master: 'user',
            id: 'usr-2',
            mode: 'edit',
            returnUrl: '/settings/users',
          }),
        }),
      }),
    );
  });

  it('should prevent deleting primary admin account and show warning', () => {
    component.onRowAction({
      action: 'delete',
      data: {
        id: 'usr-1',
        username: 'admin',
      },
    });
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'warn' }),
    );
    expect(confirmationServiceMock.confirm).not.toHaveBeenCalled();
  });
});
