import { Routes } from '@angular/router';

export const GEO_MASTERS_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'country',
    pathMatch: 'full',
  },
  {
    path: 'country',
    loadChildren: () =>
      import('./country/country.routes').then((m) => m.COUNTRY_ROUTES),
  },
  {
    path: 'state',
    loadChildren: () =>
      import('./state/state.routes').then((m) => m.STATE_ROUTES),
  },
  {
    path: 'city',
    loadChildren: () =>
      import('./city/city.routes').then((m) => m.CITY_ROUTES),
  },
  {
    path: 'postal-code',
    loadChildren: () =>
      import('./postal-code/postal-code.routes').then((m) => m.POSTAL_CODE_ROUTES),
  },
  {
    path: 'suburb',
    loadChildren: () =>
      import('./suburb/suburb.routes').then((m) => m.SUBURB_ROUTES),
  },
  {
    path: 'region',
    loadChildren: () =>
      import('./region/region.routes').then((m) => m.REGION_ROUTES),
  },
  {
    path: 'zone',
    loadChildren: () =>
      import('./zone/zone.routes').then((m) => m.ZONE_ROUTES),
  },
  {
    path: 'sub-zone',
    loadChildren: () =>
      import('./sub-zone/sub-zone.routes').then((m) => m.SUB_ZONE_ROUTES),
  },
];
