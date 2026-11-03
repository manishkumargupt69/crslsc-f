import { Routes } from '@angular/router';

export const VISIBILITY_ROUTES: Routes = [
    // {
    //     path: 'cn-tracking',
    //     data: { breadcrumb: 'CN Tracking' },
    //     loadComponent: () => import('@/pages/visibility/cn-tracking/cn-tracking.component').then((m) => m.CnTrackingComponent)
    // },
    // {
    //     path: 'order',
    //     data: { breadcrumb: 'Order Visibility' },
    //     loadComponent: () => import('@/pages/visibility/order-visibility/order-visibility.component').then((m) => m.OrderVisibilityComponent)
    // },
    {
        path: 'trip-visibility',
        data: { breadcrumb: 'Trip Visibility' },
        loadComponent: () =>
            import('./trip-tracking/trip-tracking.component').then(
                (m) => m.TripTrackingComponent
            )
    },
    {
        path: 'trip-tracking',
        data: { breadcrumb: 'Trip Tracking' },
        loadComponent: () =>
            import('./trip-tracking/trip-tracking.component').then(
                (m) => m.TripTrackingComponent
            )
    },
    {
        path: 'customer-goods-tracking',
        data: { breadcrumb: 'Customer Goods Tracking' },
        loadComponent: () => import('./customer-goods-tracking/customer-goods-tracking.component').then((m) => m.CustomerGoodsTrackingComponent)
    },
    {
        path: 'ui',
        loadComponent: () => import('./cn-tracking-ui/cn-tracking-ui.component').then((m) => m.CnTrackingUiComponent)
    },
    {
        path: 'cn-tracking',
        data: { breadcrumb: 'CN Tracking' },
        loadComponent: () =>
            import('@/pages/visibility/order-tracking/order-tracking/order-tracking.component').then(
                (m) => m.OrderTrackingComponent
            )
    },
    {
        path: 'order',
        data: { breadcrumb: 'Order Tracking' },
        loadComponent: () =>
            import('./booking-tracking/booking-tracking.component').then(
                (m) => m.BookingTrackingComponent
            )
    }
];
