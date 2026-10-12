import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TripVisibilityUiComponent } from './trip-visibility-ui.component';

describe('TripVisibilityUiComponent', () => {
  let component: TripVisibilityUiComponent;
  let fixture: ComponentFixture<TripVisibilityUiComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TripVisibilityUiComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TripVisibilityUiComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
