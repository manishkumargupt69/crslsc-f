import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OdaComponent } from './oda.component';

describe('OdaComponent', () => {
  let component: OdaComponent;
  let fixture: ComponentFixture<OdaComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OdaComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(OdaComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
