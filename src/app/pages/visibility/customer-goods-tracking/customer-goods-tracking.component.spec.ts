import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CustomerGoodsTrackingComponent } from './customer-goods-tracking.component';

describe('CustomerGoodsTrackingComponent', () => {
    let component: CustomerGoodsTrackingComponent;
    let fixture: ComponentFixture<CustomerGoodsTrackingComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [CustomerGoodsTrackingComponent]
        }).compileComponents();

        fixture = TestBed.createComponent(CustomerGoodsTrackingComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
