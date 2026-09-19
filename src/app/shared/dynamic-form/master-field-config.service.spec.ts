import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { DynamicFormSchema } from './dynamic-form.models';
import { MasterFieldConfigService } from './master-field-config.service';

describe('MasterFieldConfigService', () => {
  let service: MasterFieldConfigService;
  let apiClientMock: {
    get: ReturnType<typeof vi.fn>;
    post: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    sessionStorage.clear();
    apiClientMock = {
      get: vi.fn(),
      post: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        MasterFieldConfigService,
        { provide: ApiClientService, useValue: apiClientMock },
      ],
    });

    service = TestBed.inject(MasterFieldConfigService);
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('should initialize with pre-registered default schemas', () => {
    const quickCodeSchema = service.getSchema('quick-code');
    expect(quickCodeSchema).toBeTruthy();
    expect(quickCodeSchema?.schemaKey).toBe('quick-code');
    expect(quickCodeSchema?.groups.length).toBeGreaterThan(0);

    const clientSchema = service.getSchema('client-master');
    expect(clientSchema).toBeTruthy();
    expect(clientSchema?.schemaKey).toBe('client-master');
  });

  it('should register a custom schema and persist to memory and sessionStorage', () => {
    const customSchema: DynamicFormSchema = {
      schemaKey: 'test-schema',
      titleKey: 'label.test',
      groups: [
        {
          groupKey: 'g1',
          fields: [
            {
              name: 'title',
              labelKey: 'label.title',
              type: 'text',
              validations: { required: true },
            },
          ],
        },
      ],
    };

    service.registerSchema('test-schema', customSchema);

    const retrieved = service.getSchema('test-schema');
    expect(retrieved).toEqual(customSchema);

    const fromSession = sessionStorage.getItem('dyn_schema_test-schema');
    expect(fromSession).toBeTruthy();
    expect(JSON.parse(fromSession!).schemaKey).toBe('test-schema');
  });

  it('should fallback to sessionStorage when memory cache misses', () => {
    const mockSchema: DynamicFormSchema = {
      schemaKey: 'session-only-schema',
      groups: [],
    };
    sessionStorage.setItem(
      'dyn_schema_session-only-schema',
      JSON.stringify(mockSchema),
    );

    const retrieved = service.getSchema('session-only-schema');
    expect(retrieved).toBeTruthy();
    expect(retrieved?.schemaKey).toBe('session-only-schema');
  });

  it('should load schema from API and cache locally', async () => {
    const apiSchema: DynamicFormSchema = {
      schemaKey: 'api-schema',
      titleKey: 'label.api',
      groups: [],
    };

    apiClientMock.get.mockReturnValue(of(apiSchema));

    const schema = await firstValueFrom(
      service.loadSchemaFromApi('api-schema', '/api/schemas/api-schema'),
    );

    expect(schema).toEqual(apiSchema);
    expect(apiClientMock.get).toHaveBeenCalledWith('/api/schemas/api-schema');

    // Immediate subsequent get should return from cache without re-fetching
    const cached = service.getSchema('api-schema');
    expect(cached).toEqual(apiSchema);
  });

  it('should clear schema cache by key or completely', () => {
    service.registerSchema('temp-key', { schemaKey: 'temp-key', groups: [] });
    expect(service.getSchema('temp-key')).toBeTruthy();

    service.clearSchemaCache('temp-key');
    expect(service.getSchema('temp-key')).toBeNull();
  });
});
