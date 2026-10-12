import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TripsheetFormComponent } from './tripsheet-form.component';

describe('TripsheetFormComponent', () => {
  let component: TripsheetFormComponent;
  let fixture: ComponentFixture<TripsheetFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TripsheetFormComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TripsheetFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
