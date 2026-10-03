import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { ApiClientService } from '@/core/api/api-client.service';
import { DynamicOptionSource } from './dynamic-form.models';
import { DynamicOptionsService } from './dynamic-options.service';

describe('DynamicOptionsService', () => {
  let service: DynamicOptionsService;
  let apiClientMock: {
    post: ReturnType<typeof vi.fn>;
    get: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    apiClientMock = {
      post: vi.fn(),
      get: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        DynamicOptionsService,
        { provide: ApiClientService, useValue: apiClientMock },
      ],
    });

    service = TestBed.inject(DynamicOptionsService);
  });

  it('should return empty array if source is undefined', async () => {
    const opts = await firstValueFrom(service.getOptions(undefined));
    expect(opts).toEqual([]);
  });

  it('should return static options without filtering when no parentValue provided', async () => {
    const source: DynamicOptionSource = {
      type: 'static',
      data: [
        { label: 'Option 1', value: 1 },
        { label: 'Option 2', value: 2 },
      ],
    };

    const opts = await firstValueFrom(service.getOptions(source));
    expect(opts.length).toBe(2);
    expect(opts[0]?.label).toBe('Option 1');
  });

  it('should filter static options by parentKey when parentValue is provided', async () => {
    const source: DynamicOptionSource = {
      type: 'static',
      parentKey: 'countryId',
      data: [
        { label: 'California', value: 'CA', data: { countryId: 'USA' } },
        { label: 'Texas', value: 'TX', data: { countryId: 'USA' } },
        { label: 'Ontario', value: 'ON', data: { countryId: 'CAN' } },
      ],
    };

    const opts = await firstValueFrom(service.getOptions(source, 'USA'));
    expect(opts.length).toBe(2);
    expect(opts.map((o) => o.value)).toEqual(['CA', 'TX']);
  });

  it('should fetch from API endpoint, map labels/values, and deduplicate with cache', async () => {
    const mockApiResponse = {
      data: [
        { code: 'ACT', description: 'Active Status' },
        { code: 'INA', description: 'Inactive Status' },
      ],
    };

    apiClientMock.post.mockReturnValue(of(mockApiResponse));

    const source: DynamicOptionSource = {
      type: 'dynamic',
      endpoint: '/api/statuses',
      optionLabel: 'description',
      optionValue: 'code',
    };

    const opts1 = await firstValueFrom(service.getOptions(source));
    expect(opts1.length).toBe(2);
    expect(opts1[0]?.label).toBe('Active Status');
    expect(opts1[0]?.value).toBe('ACT');

    // Subsequent call with identical config should hit memory cache (apiClient.post called once)
    const opts2 = await firstValueFrom(service.getOptions(source));
    expect(opts2).toEqual(opts1);
    expect(apiClientMock.post).toHaveBeenCalledTimes(1);
  });

  it('should clear cache on clearCache call', async () => {
    apiClientMock.post.mockReturnValue(of({ data: [{ id: 1, name: 'Item 1' }] }));

    const source: DynamicOptionSource = {
      type: 'dynamic',
      endpoint: '/api/items',
      optionLabel: 'name',
      optionValue: 'id',
    };

    await firstValueFrom(service.getOptions(source));
    expect(apiClientMock.post).toHaveBeenCalledTimes(1);

    service.clearCache();

    await firstValueFrom(service.getOptions(source));
    expect(apiClientMock.post).toHaveBeenCalledTimes(2);
  });
});
