import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ApiLogDetailComponent } from './api-log-detail.component';

describe('ApiLogDetailComponent', () => {
  let component: ApiLogDetailComponent;
  let fixture: ComponentFixture<ApiLogDetailComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ApiLogDetailComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ApiLogDetailComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
