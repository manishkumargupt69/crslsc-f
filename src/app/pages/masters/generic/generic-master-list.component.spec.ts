import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { TranslationService } from '@/core/i18n';
import { MasterFieldConfigService } from '@/shared/dynamic-form';
import { TableSettingsService } from '@/shared/master-list/table-settings.service';
import { GeoMastersService } from '../geo-masters.service';
import { GlobalMastersService } from '../global-masters.service';
import { GenericMasterListComponent } from './generic-master-list.component';

describe('GenericMasterListComponent', () => {
  let fixture: ComponentFixture<GenericMasterListComponent>;
  let component: GenericMasterListComponent;
  let globalMastersServiceMock: {
    search: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  let geoMastersServiceMock: {
    search: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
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
  let tableSettingsServiceMock: {
    getTableSettings: ReturnType<typeof vi.fn>;
    saveTableSettings: ReturnType<typeof vi.fn>;
  };

  const mockRouteData = {
    tableKey: 'DOC-TYPE',
    schemaKey: 'DOC_TYPE',
    titleKey: 'navbar.docTypeCategory',
    formRoute: '/masters/doc-types',
    masterCategory: 'global',
    masterType: 'doc-type',
  };

  beforeEach(async () => {
    globalMastersServiceMock = {
      search: vi.fn().mockReturnValue(
        of({ data: [{ id: '1', code: 'INV', name: 'Invoice' }], total: 1 }),
      ),
      delete: vi.fn().mockReturnValue(of({ status: 'success' })),
    };
    geoMastersServiceMock = {
      search: vi.fn().mockReturnValue(of({ data: [], total: 0 })),
      delete: vi.fn().mockReturnValue(of({ status: 'success' })),
    };
    routerMock = {
      navigate: vi.fn().mockResolvedValue(true),
      url: '/masters/doc-types',
    };
    confirmationServiceMock = {
      confirm: vi.fn(),
    };
    messageServiceMock = {
      add: vi.fn(),
    };
    tableSettingsServiceMock = {
      getTableSettings: vi.fn().mockReturnValue(of([])),
      saveTableSettings: vi.fn().mockReturnValue(of({})),
    };

    await TestBed.configureTestingModule({
      imports: [GenericMasterListComponent],
      providers: [
        TranslationService,
        MasterFieldConfigService,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              data: mockRouteData,
            },
          },
        },
        { provide: Router, useValue: routerMock },
        { provide: GlobalMastersService, useValue: globalMastersServiceMock },
        { provide: GeoMastersService, useValue: geoMastersServiceMock },
        { provide: ConfirmationService, useValue: confirmationServiceMock },
        { provide: MessageService, useValue: messageServiceMock },
        { provide: TableSettingsService, useValue: tableSettingsServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(GenericMasterListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize and load global master data', () => {
    expect(component).toBeTruthy();
    expect(component.tableKey()).toBe('DOC-TYPE');
    expect(globalMastersServiceMock.search).toHaveBeenCalledWith(
      'doc-type',
      expect.objectContaining({ page: 1, limit: 25 }),
    );
    expect(component.rowData().length).toBe(1);
    expect(component.totalRecords()).toBe(1);
  });

  it('should navigate to add form on onAdd()', () => {
    component.onAdd();
    expect(routerMock.navigate).toHaveBeenCalledWith(['/masters/doc-types/add'], {
      state: {
        mode: 'add',
        schemaKey: 'DOC_TYPE',
        returnUrl: '/masters/doc-types',
      },
    });
  });

  it('should navigate to edit form on edit action', () => {
    component.onRowAction({
      action: 'edit',
      data: { id: '1', code: 'INV' },
    });
    expect(routerMock.navigate).toHaveBeenCalledWith(['/masters/doc-types/edit', '1'], {
      state: {
        mode: 'edit',
        initialValue: { id: '1', code: 'INV' },
        schemaKey: 'DOC_TYPE',
        returnUrl: '/masters/doc-types',
      },
    });
  });

  it('should prompt delete confirmation on delete action', () => {
    component.onRowAction({
      action: 'delete',
      data: { id: '1', name: 'Invoice' },
    });
    expect(confirmationServiceMock.confirm).toHaveBeenCalled();

    const config = confirmationServiceMock.confirm.mock.calls[0][0];
    config.accept();

    expect(globalMastersServiceMock.delete).toHaveBeenCalledWith('doc-type', ['1']);
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
  });
});
