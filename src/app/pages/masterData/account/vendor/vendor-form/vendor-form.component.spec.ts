import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { VendorFormComponent } from './vendor-form.component';

describe('VendorFormComponent', () => {
  let component: VendorFormComponent;
  let fixture: ComponentFixture<VendorFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VendorFormComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([])
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(VendorFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize with default autoCodeGenerated true', () => {
    expect(component.form.get('autoCodeGenerated')?.value).toBeTrue();
  });

  it('should build branchForm with gstNo control', () => {
    expect(component.branchForm.get('gstNo')).toBeDefined();
  });

  it('should sync GST prefix with State Code and PAN', () => {
    const synced = component.syncGstPan('07', 'ABCDE1234F', '07OLDPA1234F1Z5');
    expect(synced).toBe('07ABCDE1234F1Z5');
  });

  it('should validate GST against pattern with Z as 14th character', () => {
    const gstCtrl = component.branchForm.get('gstNo');
    gstCtrl?.setValue('07ABCDE1234F1Z5');
    expect(gstCtrl?.valid).toBeTrue();

    gstCtrl?.setValue('07ABCDE1234F1A5'); // Invalid 14th char (not Z)
    expect(gstCtrl?.invalid).toBeTrue();
  });

  it('should update open branch GST and saved table rows when PAN changes', () => {
    component.vendorBranchesList = [
      {
        branchName: 'Branch 1',
        email: 'b1@example.com',
        mobile: '9876543210',
        stateId: 's1',
        stateCode: '07',
        gstNo: '07OLDPA1234F1Z5',
        gstVerified: false
      }
    ];

    component.form.get('panNo')?.setValue('ABCDE1234F');

    expect(component.vendorBranchesList[0].gstNo).toBe('07ABCDE1234F1Z5');
  });
});


