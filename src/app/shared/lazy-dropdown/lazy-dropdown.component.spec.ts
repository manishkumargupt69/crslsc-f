import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { LazyDropdownComponent } from './lazy-dropdown.component';
import { ApiClientService } from '@/core/api/api-client.service';

describe('LazyDropdownComponent', () => {
  let component: LazyDropdownComponent;
  let fixture: ComponentFixture<LazyDropdownComponent>;
  let mockApiClient: any;

  beforeEach(async () => {
    mockApiClient = {
      post: jasmine.createSpy('post').and.returnValue(of({ data: { data: [], totalRecords: 0 } }))
    };

    await TestBed.configureTestingModule({
      imports: [LazyDropdownComponent],
      providers: [
        { provide: ApiClientService, useValue: mockApiClient }
      ]
    })
    .compileComponents();

    fixture = TestBed.createComponent(LazyDropdownComponent);
    component = fixture.componentInstance;
    component.optionLabel = 'name';
    component.optionValue = 'id';
    component.placeholder = 'Select an option';
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should treat empty string as empty value (placeholder visible, no clear icon)', () => {
    component.writeValue('');
    fixture.detectChanges();

    expect(component.value).toBeNull();
    expect(component.selectedOption).toBeNull();
    expect(component.hasDisplayValue).toBeFalse();

    const triggerEl = fixture.nativeElement.querySelector('.lazy-dropdown-value');
    expect(triggerEl.textContent.trim()).toBe('Select an option');
    expect(triggerEl.classList.contains('placeholder')).toBeTrue();

    const clearIcon = fixture.nativeElement.querySelector('.clear-icon');
    expect(clearIcon).toBeNull();
  });

  it('should treat null and undefined as empty values', () => {
    component.writeValue(null);
    fixture.detectChanges();
    expect(component.selectedOption).toBeNull();
    expect(component.hasDisplayValue).toBeFalse();

    component.writeValue(undefined);
    fixture.detectChanges();
    expect(component.selectedOption).toBeNull();
    expect(component.hasDisplayValue).toBeFalse();
  });

  it('should show display value and clear icon when valid option is selected', () => {
    component.selectOption({ id: 'opt1', name: 'Option One' });
    fixture.detectChanges();

    expect(component.value).toBe('opt1');
    expect(component.hasDisplayValue).toBeTrue();
    expect(component.getSelectedLabel()).toBe('Option One');

    const triggerEl = fixture.nativeElement.querySelector('.lazy-dropdown-value');
    expect(triggerEl.textContent.trim()).toBe('Option One');
    expect(triggerEl.classList.contains('placeholder')).toBeFalse();

    const clearIcon = fixture.nativeElement.querySelector('.clear-icon');
    expect(clearIcon).not.toBeNull();
  });

  it('should restore placeholder and hide clear icon on clearSelection', () => {
    component.selectOption({ id: 'opt1', name: 'Option One' });
    fixture.detectChanges();

    const event = new MouseEvent('click');
    component.clearSelection(event);
    fixture.detectChanges();

    expect(component.value).toBeNull();
    expect(component.selectedOption).toBeNull();
    expect(component.hasDisplayValue).toBeFalse();

    const triggerEl = fixture.nativeElement.querySelector('.lazy-dropdown-value');
    expect(triggerEl.textContent.trim()).toBe('Select an option');
    expect(triggerEl.classList.contains('placeholder')).toBeTrue();

    const clearIcon = fixture.nativeElement.querySelector('.clear-icon');
    expect(clearIcon).toBeNull();
  });
});
