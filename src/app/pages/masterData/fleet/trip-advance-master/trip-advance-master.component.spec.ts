import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TripAdvanceMasterComponent } from './trip-advance-master.component';

describe('TripAdvanceMasterComponent', () => {
  let component: TripAdvanceMasterComponent;
  let fixture: ComponentFixture<TripAdvanceMasterComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TripAdvanceMasterComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(TripAdvanceMasterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
