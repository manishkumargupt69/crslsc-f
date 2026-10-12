import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BidrfqResponseComponent } from './bidrfq-response.component';

describe('BidrfqResponseComponent', () => {
  let component: BidrfqResponseComponent;
  let fixture: ComponentFixture<BidrfqResponseComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BidrfqResponseComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(BidrfqResponseComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
