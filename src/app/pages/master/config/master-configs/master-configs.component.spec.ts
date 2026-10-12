import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MasterConfigsComponent } from './master-configs.component';

describe('MasterConfigsComponent', () => {
  let component: MasterConfigsComponent;
  let fixture: ComponentFixture<MasterConfigsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MasterConfigsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(MasterConfigsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
