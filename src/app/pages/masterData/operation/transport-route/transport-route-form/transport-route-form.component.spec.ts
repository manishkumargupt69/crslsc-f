import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TransportRouteFormComponent } from './transport-route-form.component';

describe('TransportRouteFormComponent', () => {
  let component: TransportRouteFormComponent;
  let fixture: ComponentFixture<TransportRouteFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TransportRouteFormComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TransportRouteFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
