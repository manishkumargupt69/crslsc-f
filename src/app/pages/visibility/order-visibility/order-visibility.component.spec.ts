import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OrderVisibilityComponent } from './order-visibility.component';

describe('OrderVisibilityComponent', () => {
    let component: OrderVisibilityComponent;
    let fixture: ComponentFixture<OrderVisibilityComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [OrderVisibilityComponent]
        }).compileComponents();

        fixture = TestBed.createComponent(OrderVisibilityComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
