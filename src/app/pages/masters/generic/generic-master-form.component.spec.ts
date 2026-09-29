import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { TranslationService } from '@/core/i18n';
import { MasterFieldConfigService } from '@/shared/dynamic-form';
import { GeoMastersService } from '../geo-masters.service';
import { GlobalMastersService } from '../global-masters.service';
import { GenericMasterFormComponent } from './generic-master-form.component';

describe('GenericMasterFormComponent', () => {
  let fixture: ComponentFixture<GenericMasterFormComponent>;
  let component: GenericMasterFormComponent;
  let globalMastersServiceMock: {
    add: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    getById: ReturnType<typeof vi.fn>;
  };
  let geoMastersServiceMock: {
    add: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    getById: ReturnType<typeof vi.fn>;
  };
  let routerMock: {
    navigateByUrl: ReturnType<typeof vi.fn>;
    getCurrentNavigation: ReturnType<typeof vi.fn>;
    url: string;
  };
  let messageServiceMock: {
    add: ReturnType<typeof vi.fn>;
  };

  const mockRouteData = {
    schemaKey: 'DOC_TYPE',
    titleKey: 'navbar.docTypeCategory',
    returnUrl: '/masters/doc-types',
    masterCategory: 'global',
    masterType: 'doc-type',
  };

  beforeEach(async () => {
    globalMastersServiceMock = {
      add: vi.fn().mockReturnValue(of({ status: 'success', data: { id: '1' } })),
      update: vi.fn().mockReturnValue(of({ status: 'success', data: { id: '1' } })),
      getById: vi.fn().mockReturnValue(of({ data: { id: '1', name: 'Invoice' } })),
    };
    geoMastersServiceMock = {
      add: vi.fn().mockReturnValue(of({ status: 'success' })),
      update: vi.fn().mockReturnValue(of({ status: 'success' })),
      getById: vi.fn().mockReturnValue(of({ data: {} })),
    };
    routerMock = {
      navigateByUrl: vi.fn().mockResolvedValue(true),
      getCurrentNavigation: vi.fn().mockReturnValue(null),
      url: '/masters/doc-types/add',
    };
    messageServiceMock = {
      add: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [GenericMasterFormComponent],
      providers: [
        TranslationService,
        MasterFieldConfigService,
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              data: mockRouteData,
              paramMap: {
                get: vi.fn().mockReturnValue(null),
              },
            },
          },
        },
        { provide: Router, useValue: routerMock },
        { provide: GlobalMastersService, useValue: globalMastersServiceMock },
        { provide: GeoMastersService, useValue: geoMastersServiceMock },
        { provide: MessageService, useValue: messageServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(GenericMasterFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize with correct route state and add mode', () => {
    expect(component).toBeTruthy();
    expect(component.schemaKey()).toBe('DOC_TYPE');
    expect(component.mode()).toBe('add');
    expect(component.returnUrl()).toBe('/masters/doc-types');
  });

  it('should call globalMastersService.add on submit in add mode', () => {
    const formData = { code: 'INV', name: 'Invoice' };
    component.onSubmit(formData);

    expect(globalMastersServiceMock.add).toHaveBeenCalledWith('doc-type', formData);
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
    expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/masters/doc-types');
  });

  it('should call globalMastersService.update on submit in edit mode', () => {
    component.mode.set('edit');
    component.itemId.set('10');

    const formData = { name: 'Updated Invoice' };
    component.onSubmit(formData);

    expect(globalMastersServiceMock.update).toHaveBeenCalledWith('doc-type', '10', formData);
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' }),
    );
  });

  it('should navigate back to returnUrl on onCancel()', () => {
    component.onCancel();
    expect(routerMock.navigateByUrl).toHaveBeenCalledWith('/masters/doc-types');
  });
});
