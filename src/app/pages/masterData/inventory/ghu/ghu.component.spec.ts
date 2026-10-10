import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GhuComponent } from './ghu.component';

describe('GhuComponent', () => {
  let component: GhuComponent;
  let fixture: ComponentFixture<GhuComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GhuComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(GhuComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
