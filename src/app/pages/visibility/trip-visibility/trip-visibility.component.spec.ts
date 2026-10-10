import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TripVisibilityComponent } from './trip-visibility.component';

describe('TripVisibilityComponent', () => {
    let component: TripVisibilityComponent;
    let fixture: ComponentFixture<TripVisibilityComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [TripVisibilityComponent]
        }).compileComponents();

        fixture = TestBed.createComponent(TripVisibilityComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
