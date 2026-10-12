import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EmptyTripFormComponent } from './empty-trip-form.component';

describe('EmptyTripFormComponent', () => {
  let component: EmptyTripFormComponent;
  let fixture: ComponentFixture<EmptyTripFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EmptyTripFormComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(EmptyTripFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
