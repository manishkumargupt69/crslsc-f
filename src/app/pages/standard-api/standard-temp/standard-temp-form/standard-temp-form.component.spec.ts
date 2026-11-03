import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { StandardTempFormComponent } from './standard-temp-form.component';
import { StandardTempService } from '../standard-temp.service';

describe('StandardTempFormComponent', () => {
  let component: StandardTempFormComponent;
  let fixture: ComponentFixture<StandardTempFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StandardTempFormComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        ConfirmationService,
        MessageService
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(StandardTempFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize dynamic fields properly from payload', () => {
    const mockPayload = {
      gboNo: 'TEST-123',
      loadWeight: 5000,
      isHazordous: false,
      subServiceNames: ['FTL Transportation']
    };

    component.buildDynamicFields(mockPayload);
    expect(component.fields.length).toBe(4);

    const gboField = component.fields.find(f => f.key === 'gboNo');
    expect(gboField?.type).toBe('string');
    expect(gboField?.value).toBe('TEST-123');

    const weightField = component.fields.find(f => f.key === 'loadWeight');
    expect(weightField?.type).toBe('string');
    expect(weightField?.value).toBe(5000);

    const hazField = component.fields.find(f => f.key === 'isHazordous');
    expect(hazField?.type).toBe('boolean');
    expect(hazField?.value).toBe(false);

    const subServiceField = component.fields.find(f => f.key === 'subServiceNames');
    expect(subServiceField?.type).toBe('array');
  });

  it('should exclude fields containing Id from the dynamic payload fields and sanitized payload', () => {
    const rawPayloadWithIds = {
      id: '5b1dfe8f-fdab-497d-ab6a-cf098009c89f',
      branchId: '13706e85-3ac2-473a-a4a0-d62534cf0fe4',
      clientId: 1024,
      companyId: '2c166e08-1530-4cdb-9550-eb0676693b08',
      createdById: 'f4604292-96ef-458f-8a47-0d3e6f9016d6',
      createdBy: 'INNOLABS TECH',
      createdByRole: 'Admin',
      gboNo: 'TEST-ORD-2026-008',
      remarks: 'Handle with care',
      loadWeight: 12500
    };

    component.buildDynamicFields(rawPayloadWithIds);

    // Only non-id operational fields should be created as form fields
    expect(component.fields.length).toBe(3);
    const fieldKeys = component.fields.map(f => f.key);
    expect(fieldKeys).toContain('gboNo');
    expect(fieldKeys).toContain('remarks');
    expect(fieldKeys).toContain('loadWeight');

    // All ID and metadata fields should be strictly excluded
    expect(fieldKeys).not.toContain('id');
    expect(fieldKeys).not.toContain('branchId');
    expect(fieldKeys).not.toContain('clientId');
    expect(fieldKeys).not.toContain('companyId');
    expect(fieldKeys).not.toContain('createdById');
    expect(fieldKeys).not.toContain('createdBy');
    expect(fieldKeys).not.toContain('createdByRole');

    // Verify filterPayloadExclusions method
    const sanitized = component.filterPayloadExclusions(rawPayloadWithIds);
    expect(sanitized['branchId']).toBeUndefined();
    expect(sanitized['clientId']).toBeUndefined();
    expect(sanitized['companyId']).toBeUndefined();
    expect(sanitized['createdById']).toBeUndefined();
    expect(sanitized['gboNo']).toBe('TEST-ORD-2026-008');
  });

  it('should construct updated payload from fields without any ID fields', () => {
    component.fields = [
      { key: 'gboNo', label: 'GBO Number', type: 'string', value: 'NEW-ORD', originalValue: 'OLD', isModified: true },
      { key: 'loadWeight', label: 'Load Weight', type: 'string', value: 8000, originalValue: 5000, isModified: true },
      { key: 'isHazordous', label: 'Is Hazardous', type: 'boolean', value: true, originalValue: false, isModified: true }
    ];

    const built = component.buildPayloadFromFields();
    expect(built['gboNo']).toBe('NEW-ORD');
    expect(built['loadWeight']).toBe(8000);
    expect(built['isHazordous']).toBe(true);
    expect(built['branchId']).toBeUndefined();
    expect(built['clientId']).toBeUndefined();
  });

  it('should detect and handle nested array of objects like gsrnDetails', () => {
    const payloadWithNestedArray = {
      gboNo: 'TEST-ORD-001',
      gsrnDetails: [
        {
          cgst: 405,
          igst: 0,
          make: 'Bosch',
          sgst: 405,
          amount: 5310,
          gsrnQty: 10,
          gsrnUom: 'NOS',
          remarks: 'Fresh stock',
          gsrnRate: 450,
          itemName: 'Brake Pad',
          serialNo: ['SN00199', 'SN00299'],
          invStatus: 'New',
          itemStatus: 'Available',
          amountWithoutTax: 4500
        }
      ]
    };

    component.buildDynamicFields(payloadWithNestedArray);

    expect(component.primitiveFields.length).toBe(1);
    expect(component.primitiveFields[0].key).toBe('gboNo');

    expect(component.nestedFields.length).toBe(1);
    const gsrnField = component.nestedFields[0];
    expect(gsrnField.key).toBe('gsrnDetails');
    expect(gsrnField.type).toBe('nested-array');
    expect(gsrnField.items?.length).toBe(1);

    const firstRow = gsrnField.items![0];
    const serialField = firstRow.find(f => f.key === 'serialNo');
    expect(serialField?.type).toBe('array');
    expect(serialField?.value).toEqual(['SN00199', 'SN00299']);

    const makeField = firstRow.find(f => f.key === 'make');
    expect(makeField?.type).toBe('string');
    expect(makeField?.value).toBe('Bosch');

    // Test building payload back
    const reconstructed = component.buildPayloadFromFields();
    expect(reconstructed['gsrnDetails']).toBeDefined();
    expect(reconstructed['gsrnDetails'].length).toBe(1);
    expect(reconstructed['gsrnDetails'][0].make).toBe('Bosch');
    expect(reconstructed['gsrnDetails'][0].serialNo).toEqual(['SN00199', 'SN00299']);
    expect(reconstructed['gsrnDetails'][0].amount).toBe(5310);
  });

  describe('Next and Previous Navigation', () => {
    beforeEach(() => {
      component.recordList = [
        { id: 'rec-1', apiName: 'API 1', endpoint: '/test1', payload: { name: 'Item 1' }, status: 'FAILED', errorMessage: 'Err 1' },
        { id: 'rec-2', apiName: 'API 2', endpoint: '/test2', payload: { name: 'Item 2' }, status: 'FAILED', errorMessage: 'Err 2' }
      ];
      component.currentIndex = 0;
      component.currentPage = 1;
      component.totalRecords = 3;
      component.recordId = 'rec-1';
    });

    it('should correctly determine canGoPrevious and hasNextRecord', () => {
      expect(component.canGoPrevious).toBe(false);
      expect(component.hasNextRecord).toBe(true);

      component.currentIndex = 1;
      expect(component.canGoPrevious).toBe(true);
    });

    it('should navigate to previous record when onPrevious is called', () => {
      component.currentIndex = 1;
      component.recordId = 'rec-2';
      spyOn(component, 'loadRecordAtIndex').and.callThrough();

      component.onPrevious();

      expect(component.currentIndex).toBe(0);
      expect(component.recordId).toBe('rec-1');
    });

    it('should advance to next record within current list on advanceToNextRecord', () => {
      spyOn(component, 'loadRecordAtIndex').and.callThrough();

      component.advanceToNextRecord();

      expect(component.currentIndex).toBe(1);
      expect(component.recordId).toBe('rec-2');
    });

    it('should call getStandardTempList for next page when response length is reached', () => {
      component.currentIndex = 1; // at end of 2 records
      const service = TestBed.inject(StandardTempService);
      spyOn(service, 'getStandardTempList').and.returnValue({
        subscribe: (callbacks: any) => {
          callbacks.next({
            data: {
              data: [{ id: 'rec-3', apiName: 'API 3', endpoint: '/test3', payload: { name: 'Item 3' }, status: 'FAILED', errorMessage: null }],
              totalRecords: 3
            }
          });
          return { unsubscribe() {} };
        }
      } as any);

      component.advanceToNextRecord();

      expect(service.getStandardTempList).toHaveBeenCalledWith(jasmine.objectContaining({ page: 2 }));
      expect(component.recordList.length).toBe(3);
      expect(component.currentIndex).toBe(2);
      expect(component.recordId).toBe('rec-3');
    });
  });
});

