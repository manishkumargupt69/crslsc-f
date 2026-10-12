import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MechanicWorkScreenComponent } from './mechanic-work-screen.component';

describe('MechanicWorkScreenComponent', () => {
  let component: MechanicWorkScreenComponent;
  let fixture: ComponentFixture<MechanicWorkScreenComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MechanicWorkScreenComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(MechanicWorkScreenComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
