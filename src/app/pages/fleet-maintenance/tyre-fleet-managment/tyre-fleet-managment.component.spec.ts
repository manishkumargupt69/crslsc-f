import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TyreFleetManagmentComponent } from './tyre-fleet-managment.component';

describe('TyreFleetManagmentComponent', () => {
  let component: TyreFleetManagmentComponent;
  let fixture: ComponentFixture<TyreFleetManagmentComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TyreFleetManagmentComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TyreFleetManagmentComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
