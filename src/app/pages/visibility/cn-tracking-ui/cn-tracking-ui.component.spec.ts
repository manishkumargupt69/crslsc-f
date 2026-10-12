import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { CnTrackingUiComponent } from './cn-tracking-ui.component';

describe('CnTrackingUiComponent', () => {
  let component: CnTrackingUiComponent;
  let fixture: ComponentFixture<CnTrackingUiComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CnTrackingUiComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CnTrackingUiComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
