import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ServiceNetworkComponent } from './service-network.component';

describe('ServiceNetworkComponent', () => {
  let component: ServiceNetworkComponent;
  let fixture: ComponentFixture<ServiceNetworkComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ServiceNetworkComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ServiceNetworkComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
