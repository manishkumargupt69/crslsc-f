import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ExternalJobSheetManagmentComponent } from './external-job-sheet-managment.component';

describe('ExternalJobSheetManagmentComponent', () => {
  let component: ExternalJobSheetManagmentComponent;
  let fixture: ComponentFixture<ExternalJobSheetManagmentComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExternalJobSheetManagmentComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ExternalJobSheetManagmentComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
