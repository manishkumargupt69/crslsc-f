import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LazyDropdownComponent } from './lazy-dropdown.component';

describe('LazyDropdownComponent', () => {
  let component: LazyDropdownComponent;
  let fixture: ComponentFixture<LazyDropdownComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LazyDropdownComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(LazyDropdownComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
