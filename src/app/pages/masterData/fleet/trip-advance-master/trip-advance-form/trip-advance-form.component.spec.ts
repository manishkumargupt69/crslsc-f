import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TripAdvanceFormComponent } from './trip-advance-form.component';

describe('TripAdvanceFormComponent', () => {
  let component: TripAdvanceFormComponent;
  let fixture: ComponentFixture<TripAdvanceFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TripAdvanceFormComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(TripAdvanceFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
