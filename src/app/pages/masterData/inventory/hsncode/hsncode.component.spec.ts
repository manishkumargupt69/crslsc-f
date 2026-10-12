import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HSNCodeComponent } from './hsncode.component';

describe('HSNCodeComponent', () => {
  let component: HSNCodeComponent;
  let fixture: ComponentFixture<HSNCodeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HSNCodeComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(HSNCodeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
