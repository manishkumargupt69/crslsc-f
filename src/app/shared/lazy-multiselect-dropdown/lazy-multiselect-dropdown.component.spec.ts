import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LazyMultiselectDropdownComponent } from './lazy-multiselect-dropdown.component';

describe('LazyMultiselectDropdownComponent', () => {
  let component: LazyMultiselectDropdownComponent;
  let fixture: ComponentFixture<LazyMultiselectDropdownComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LazyMultiselectDropdownComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(LazyMultiselectDropdownComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
