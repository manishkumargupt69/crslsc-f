# Architecture Overview

## Route & Module Map
- Auth (`/auth/*`): login, register, OTP, reset, error pages; guarded by LoginGuard/OtpFlowGuard.
- Shell: `AppLayout` (Ultima layout) wrapping authenticated routes.
- Dashboards: analytics default landing.
- Operations (`/operations/*`): booking-request, hub-management, CN, transport/non-transport job planning, config forms.
- Procurement (`/procurement/*`): PR, RFQ, PO, approvals, vendor portal, vendor team/equipment, tables.
- Master (`/master/*`): geo-location, client/party, network, item, finance, process, API list, document, admin, etc.
- Tracking (`/tracking`): standalone component with map, filters, playback, summary tiles.
- Utility/Blocks/Apps/UIkit/Visibility/MobileApp: additional feature groups loaded lazily.

## Runtime Composition
- Bootstrap: `main.ts` ? AppComponent ? Router.
- Layout: Ultima shell + PrimeNG Aura preset; global styles in `src/styles.scss`, theme overrides in `app.config.ts`.
- Navigation: lazy-loaded routes defined in `app.routes.ts`; breadcrumbs via route data.
- Guards: `AuthGuard` for protected routes; `LoginGuard` prevents logged-in users from auth pages; `OtpFlowGuard` gates OTP/reset flows.

## Data & Services
- Base URLs: `environment/*.ts` (dev/prod/test) define `baseUrl` and `baseUrls.ai`.
- Endpoints: central map `app/apiEndPoint.ts` consumed by feature services.
- HTTP interceptor: `src/auth-interceptor.ts.ts` clones requests, adds Authorization/Company/Year/Language/Branch/Role headers, shows loader, handles 401/404/500 with snackbars + logout on 401.
- Tracking: `tracking.service.ts` uses HttpClient, caches responses with `shareReplay`, maps API payloads to typed models; playback and summary helpers included.
- Mapping: `tracking-map.service.ts` wraps Leaflet for OSM/ArcGIS tiles, clustering, markers, playback polylines.

## UI Patterns & Theming
- Component model: mix of standalone components and feature modules; PrimeNG components for form controls, dialogs, tables; AG Grid for complex grids.
- Theming: Ultima paid theme plus Aura preset; semantic palette + form density overrides in `app.config.ts`.
- Interaction: LoaderService for request states; UtilityService for snackbars; signals drive local UI state (tracking filters, tabs, playback).

## Build & Tooling
- Scripts: `npm start` (dev), `npm run build`, `npm run format:check`.
- CI: `.github/workflows/ci.yml` runs install, format check, and build (extend with tests later).
- Dependencies: Angular 19, PrimeNG 19, Ultima theme assets, Leaflet, AG Grid, Chart.js, RxJS, Tailwind (helper), Prettier.

## Security & Observability
- Auth context persisted in `localStorage` (loginInfo, company, branch, role, etc.).
- Interceptor-enforced headers ensure backend context; 401 triggers logout; errors surfaced via snackbars.

## Known Gaps / Next Steps
- API contracts: add OpenAPI specs ? generate typed clients (e.g., openapi-typescript-codegen) and mock server for contract tests.
- Testing: add unit specs for guards/interceptor/services; add E2E (Playwright/Cypress) for auth, booking, procurement, tracking.
- CI enhancement: add lint/test stages and preview deploy once tests stabilize.
- Docs: per-domain READMEs and API reference once contracts are available.
