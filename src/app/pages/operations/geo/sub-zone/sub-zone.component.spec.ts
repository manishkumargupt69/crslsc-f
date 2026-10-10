import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SubZoneComponent } from './sub-zone.component';

describe('SubZoneComponent', () => {
  let component: SubZoneComponent;
  let fixture: ComponentFixture<SubZoneComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SubZoneComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SubZoneComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
