import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { of } from 'rxjs';
import { FormNavigationMode } from '@/core/guards/guard.models';
import { DynamicFormComponent } from './dynamic-form.component';
import { DynamicFormSchema } from './dynamic-form.models';
import { DynamicOptionsService } from './dynamic-options.service';
import { MasterFieldConfigService } from './master-field-config.service';

@Component({
  standalone: true,
  imports: [DynamicFormComponent],
  template: `
    <app-dynamic-form
      [schemaKey]="schemaKey()"
      [schema]="customSchema()"
      [initialValue]="initialValue()"
      [mode]="mode()"
      [loading]="loading()"
      (formSave)="onSave($event)"
      (formSaveAndExit)="onSaveAndExit($event)"
      (formSubmit)="onSubmit($event)"
      (formCancel)="onCancel()"
      (formReset)="onReset()"
      (fieldChange)="onFieldChange($event)"
    ></app-dynamic-form>
  `,
})
class TestHostComponent {
  readonly schemaKey = signal<string | undefined>('quick-code');
  readonly customSchema = signal<DynamicFormSchema | undefined>(undefined);
  readonly initialValue = signal<Record<string, any>>({});
  readonly mode = signal<FormNavigationMode>('add');
  readonly loading = signal(false);

  onSave = vi.fn();
  onSaveAndExit = vi.fn();
  onSubmit = vi.fn();
  onCancel = vi.fn();
  onReset = vi.fn();
  onFieldChange = vi.fn();
}

describe('DynamicFormComponent', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let host: TestHostComponent;
  let dynamicFormComponent: DynamicFormComponent;
  let masterFieldConfigService: MasterFieldConfigService;
  let dynamicOptionsServiceMock: {
    getOptions: ReturnType<typeof vi.fn>;
    clearCache: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    dynamicOptionsServiceMock = {
      getOptions: vi.fn().mockReturnValue(of([])),
      clearCache: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [
        MasterFieldConfigService,
        { provide: DynamicOptionsService, useValue: dynamicOptionsServiceMock },
      ],
    }).compileComponents();

    masterFieldConfigService = TestBed.inject(MasterFieldConfigService);
    fixture = TestBed.createComponent(TestHostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();

    const debugEl = fixture.debugElement.query(By.directive(DynamicFormComponent));
    dynamicFormComponent = debugEl.componentInstance;
  });

  it('should initialize and build form controls from schemaKey (quick-code)', () => {
    expect(dynamicFormComponent).toBeTruthy();
    expect(dynamicFormComponent.form.contains('codeType')).toBe(true);
    expect(dynamicFormComponent.form.contains('codeValue')).toBe(true);
    expect(dynamicFormComponent.form.contains('moduleName')).toBe(true);
    expect(dynamicFormComponent.form.contains('description')).toBe(true);
  });

  it('should build form controls from custom explicit schema', () => {
    const testSchema: DynamicFormSchema = {
      schemaKey: 'test-custom',
      titleKey: 'label.title',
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
            {
              name: 'age',
              labelKey: 'label.age',
              type: 'number',
              defaultValue: 25,
            },
          ],
        },
      ],
    };

    host.schemaKey.set(undefined);
    host.customSchema.set(testSchema);
    fixture.detectChanges();
    dynamicFormComponent.initForm();

    expect(dynamicFormComponent.form.contains('title')).toBe(true);
    expect(dynamicFormComponent.form.contains('age')).toBe(true);
    expect(dynamicFormComponent.form.get('age')?.value).toBe(25);
  });

  it('should block submission and mark controls as touched on invalid submit', () => {
    dynamicFormComponent.onSubmit();

    expect(dynamicFormComponent.form.invalid).toBe(true);
    expect(dynamicFormComponent.form.get('codeType')?.touched).toBe(true);
    expect(host.onSubmit).not.toHaveBeenCalled();
  });

  it('should emit formSubmit with raw values on valid submit (submit: true)', () => {
    dynamicFormComponent.form.patchValue({
      codeType: 'Status',
      codeValue: 'ACTIVE',
      moduleName: 'GLOBAL',
      description: 'Active entity',
    });

    dynamicFormComponent.onSubmit();

    expect(host.onSubmit).toHaveBeenCalledWith({
      codeType: 'Status',
      codeValue: 'ACTIVE',
      moduleName: 'GLOBAL',
      description: 'Active entity',
      submit: true,
    });
  });

  it('should emit formSave with submit: false on valid onSave call', () => {
    dynamicFormComponent.form.patchValue({
      codeType: 'Status',
      codeValue: 'DRAFT',
      moduleName: 'GLOBAL',
      description: 'Draft entity',
    });

    dynamicFormComponent.onSave();

    expect(host.onSave).toHaveBeenCalledWith({
      codeType: 'Status',
      codeValue: 'DRAFT',
      moduleName: 'GLOBAL',
      description: 'Draft entity',
      submit: false,
    });
  });

  it('should emit formSaveAndExit with submit: false on valid onSaveAndExit call', () => {
    dynamicFormComponent.form.patchValue({
      codeType: 'Status',
      codeValue: 'DRAFT_EXIT',
      moduleName: 'GLOBAL',
      description: 'Draft exit entity',
    });

    dynamicFormComponent.onSaveAndExit();

    expect(host.onSaveAndExit).toHaveBeenCalledWith({
      codeType: 'Status',
      codeValue: 'DRAFT_EXIT',
      moduleName: 'GLOBAL',
      description: 'Draft exit entity',
      submit: false,
    });
  });

  it('should support FormArray tabular repeating rows in client-master schema', () => {
    host.schemaKey.set('client-master');
    fixture.detectChanges();
    dynamicFormComponent.initForm();

    expect(dynamicFormComponent.form.contains('addresses')).toBe(true);
    const addressesArray = dynamicFormComponent.getFormArray('addresses');
    expect(addressesArray).toBeTruthy();
    expect(addressesArray.length).toBe(0);

    const schema = masterFieldConfigService.getSchema('client-master');
    const tableField = schema?.groups[1]?.fields[0];
    expect(tableField).toBeTruthy();

    // Add row
    dynamicFormComponent.addRow(tableField!, {
      addressType: 'Billing',
      addressLine1: '123 Main St',
      city: 'Metropolis',
      postalCode: '10001',
    });

    expect(addressesArray.length).toBe(1);
    expect(addressesArray.at(0).get('addressType')?.value).toBe('Billing');
    expect(addressesArray.at(0).get('city')?.value).toBe('Metropolis');

    // Remove row
    dynamicFormComponent.removeRow(tableField!, 0);
    expect(addressesArray.length).toBe(0);
  });

  it('should disable form in view mode', () => {
    host.mode.set('view');
    fixture.detectChanges();
    dynamicFormComponent.initForm();

    expect(dynamicFormComponent.form.disabled).toBe(true);

    host.mode.set('edit');
    fixture.detectChanges();
    dynamicFormComponent.initForm();

    expect(dynamicFormComponent.form.enabled).toBe(true);
  });

  it('should emit fieldChange when a control value changes', () => {
    dynamicFormComponent.form.get('codeValue')?.setValue('NEW_CODE');

    expect(host.onFieldChange).toHaveBeenCalledWith({
      field: 'codeValue',
      value: 'NEW_CODE',
    });
  });

  it('should handle cascading dropdown dependencies', () => {
    dynamicOptionsServiceMock.getOptions.mockReturnValue(
      of([
        { label: 'California', value: 'CA' },
        { label: 'New York', value: 'NY' },
      ]),
    );

    const cascadingSchema: DynamicFormSchema = {
      schemaKey: 'cascading-test',
      groups: [
        {
          groupKey: 'locations',
          fields: [
            {
              name: 'countryId',
              labelKey: 'label.country',
              type: 'select',
              options: { type: 'static', data: [{ label: 'USA', value: 'US' }] },
            },
            {
              name: 'stateId',
              labelKey: 'label.state',
              type: 'select',
              dependsOn: 'countryId',
              options: { type: 'dynamic', endpoint: '/api/states' },
            },
          ],
        },
      ],
    };

    host.schemaKey.set(undefined);
    host.customSchema.set(cascadingSchema);
    fixture.detectChanges();
    dynamicFormComponent.initForm();

    expect(dynamicFormComponent.form.contains('countryId')).toBe(true);
    expect(dynamicFormComponent.form.contains('stateId')).toBe(true);

    // Simulate changing countryId
    dynamicFormComponent.form.get('countryId')?.setValue('US');

    expect(dynamicOptionsServiceMock.getOptions).toHaveBeenCalledWith(
      expect.objectContaining({ endpoint: '/api/states' }),
      'US',
    );
  });
});
