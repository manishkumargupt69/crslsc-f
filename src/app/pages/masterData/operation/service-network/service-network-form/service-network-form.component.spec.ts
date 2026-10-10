import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ServiceNetworkFormComponent } from './service-network-form.component';

describe('ServiceNetworkFormComponent', () => {
  let component: ServiceNetworkFormComponent;
  let fixture: ComponentFixture<ServiceNetworkFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ServiceNetworkFormComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ServiceNetworkFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
