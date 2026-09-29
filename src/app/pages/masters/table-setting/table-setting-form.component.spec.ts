import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of, throwError } from 'rxjs';
import { TABLE_SETTING_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { IndexedDbStoreService, TranslationService } from '@/core/i18n';
import { TableSettingFormComponent } from './table-setting-form.component';

describe('TableSettingFormComponent', () => {
  let component: TableSettingFormComponent;
  let fixture: ComponentFixture<TableSettingFormComponent>;
  let apiClientMock: {
    post: ReturnType<typeof vi.fn>;
    get: ReturnType<typeof vi.fn>;
  };
  let indexedDbMock: {
    deleteTableSetting: ReturnType<typeof vi.fn>;
    saveTableSetting: ReturnType<typeof vi.fn>;
  };
  let messageServiceMock: {
    add: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    apiClientMock = {
      post: vi.fn().mockReturnValue(of({ status: 'success', message: 'Saved successfully', data: {} })),
      get: vi.fn().mockReturnValue(of({})),
    };

    indexedDbMock = {
      deleteTableSetting: vi.fn().mockResolvedValue(undefined),
      saveTableSetting: vi.fn().mockResolvedValue(undefined),
    };

    messageServiceMock = {
      add: vi.fn(),
    };

    const translationServiceMock = {
      translate: vi.fn((key: string, fallback?: string) => fallback || key),
      languageCode: vi.fn().mockReturnValue('en'),
    };

    await TestBed.configureTestingModule({
      imports: [TableSettingFormComponent],
      providers: [
        provideRouter([]),
        { provide: ApiClientService, useValue: apiClientMock },
        { provide: IndexedDbStoreService, useValue: indexedDbMock },
        { provide: MessageService, useValue: messageServiceMock },
        { provide: TranslationService, useValue: translationServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TableSettingFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should validate invalid JSON', () => {
    component.form.get('settings')?.setValue('{ invalid: json');
    expect(component.validateJson()).toBe(false);
    expect(component.jsonError()).toContain('Invalid JSON');
  });

  it('should validate valid JSON', () => {
    component.form.get('settings')?.setValue('[{"field":"test","headerName":"Test"}]');
    expect(component.validateJson()).toBe(true);
    expect(component.jsonError()).toBe('');
  });

  it('should format JSON nicely', () => {
    component.form.get('settings')?.setValue('{"a":1}');
    component.formatJson();
    expect(component.form.get('settings')?.value).toBe('{\n  "a": 1\n}');
  });

  it('should not submit if form is invalid', () => {
    component.form.get('tableName')?.setValue('');
    component.form.get('settings')?.setValue('');
    component.onSubmit();
    expect(apiClientMock.post).not.toHaveBeenCalled();
  });

  it('should submit valid payload and invalidate IndexedDB cache', () => {
    component.form.get('tableName')?.setValue('QUICK-CODE');
    component.form.get('settings')?.setValue('[{"field":"codeType","headerName":"Code Type"}]');

    component.onSubmit();

    expect(apiClientMock.post).toHaveBeenCalledWith(
      TABLE_SETTING_ENDPOINTS.SAVE,
      {
        tableName: 'QUICK-CODE',
        settings: [{ field: 'codeType', headerName: 'Code Type' }],
      }
    );
    expect(indexedDbMock.deleteTableSetting).toHaveBeenCalledWith('QUICK-CODE');
    expect(messageServiceMock.add).toHaveBeenCalledWith(
      expect.objectContaining({ severity: 'success' })
    );
  });

  it('should fetch existing table settings and populate form', () => {
    const mockSettings = [{ field: 'codeValue', headerName: 'Code Value' }];
    apiClientMock.post.mockReturnValueOnce(of({ status: 'success', data: { settings: mockSettings } }));

    component.form.get('tableName')?.setValue('QUICK-CODE');
    component.fetchCurrentSettings();

    expect(apiClientMock.post).toHaveBeenCalledWith(
      TABLE_SETTING_ENDPOINTS.GET_EFFECTIVE_SETTING,
      { tableName: 'QUICK-CODE' }
    );
    expect(component.form.get('settings')?.value).toContain('codeValue');
  });

  it('should reset form state on reset', () => {
    component.form.get('tableName')?.setValue('TEST');
    component.form.get('settings')?.setValue('{}');
    component.onReset();
    expect(component.form.get('tableName')?.value).toBeFalsy();
    expect(component.jsonError()).toBe('');
  });
});
