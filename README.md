# TMS Frontend

Angular 19 single-page application for transport and logistics workflows including booking, operations, procurement, master data, tracking, visibility, and utility tools.

The UI layer is built with PrimeNG 19 and the Ultima theme system, with Aura-based preset customization in the app config.

## Project Instructions

For project-specific implementation rules, architecture guidance, form standards, dynamic form conventions, theme rules, and coding instructions, use [AGENTS.md](D:\Projects\Tms-frontend\AGENTS.md).

## Tech Stack

- Angular 19
- PrimeNG 19
- Ultima theme on top of PrimeNG
- AG Grid 34
- Reactive Forms
- Dynamic JSON-based forms
- RxJS 7
- Leaflet + marker clustering
- Tailwind utilities where already used

## Getting Started

- Install dependencies: `npm install`
- Start local dev server: `npm start`
- Run Angular dev build watch: `npm run watch`
- Build production bundle: `npm run build`
- Run tests: `npm test`
- Format code: `npm run format`

Default local dev URL:
- `http://localhost:4200/`

## Build and Serve Configurations

The Angular workspace defines these named configurations:

- `local`
  Uses `src/environment/environment.ts`
- `development`
  Replaces with `src/environment/environment.dev.ts`
- `staging`
  Replaces with `src/environment/environment.test.ts`
- `production`
  Replaces with `src/environment/environment.prod.ts`

Notes:
- `npm start` runs `ng serve`
- `ng serve` defaults to the `local` configuration in `angular.json`
- `npm run build` defaults to the `production` configuration

Useful examples:
- `ng serve --configuration local`
- `ng serve --configuration development`
- `ng build --configuration staging`
- `ng build --configuration production`

## Environment Setup

Environment files:

- [environment.ts](D:\Projects\Tms-frontend\src\environment\environment.ts)
- [environment.dev.ts](D:\Projects\Tms-frontend\src\environment\environment.dev.ts)
- [environment.test.ts](D:\Projects\Tms-frontend\src\environment\environment.test.ts)
- [environment.prod.ts](D:\Projects\Tms-frontend\src\environment\environment.prod.ts)

Current environment shape:

| key | purpose | current default |
|---|---|---|
| `production` | runtime mode flag | `false` in local/dev/test |
| `baseUrls.api` | core backend base URL | `/api/` |
| `baseUrls.ai` | AI/utility service base URL | `http://34.100.253.156:8000/` |
| `secretKey` | client-side crypto seed/key | shared project value |

Important update:
- The project now uses relative `/api/` for the core backend base URL in current environment files rather than hardcoded local IP addresses.

## Current Structure

Top-level app areas under [src/app](D:\Projects\Tms-frontend\src\app):

- `apps`
- `core`
- `guards`
- `layout`
- `pages`
- `shared`
- `types`

Feature areas under [src/app/pages](D:\Projects\Tms-frontend\src\app\pages):

- `auth`
- `blocks`
- `booking-request`
- `dashboard`
- `landing`
- `master`
- `mobileApp`
- `operations`
- `procurement`
- `service`
- `tracking`
- `uikit`
- `usermanagement`
- `utility`
- `visibility`

## Architecture Overview

Routing and shell:
- Root routes are defined in [app.routes.ts](D:\Projects\Tms-frontend\src\app.routes.ts)
- Auth routes load under `/auth`
- Authenticated screens render inside `AppLayout`
- Protected feature areas use `AuthGuard`

Key routed areas:
- `/dashboards`
- `/master`
- `/operations`
- `/procurement`
- `/tracking`
- `/utility`
- `/apps`
- `/blocks`
- `/uikit`
- `/mobile-app`
- `/visibility`

Core shared pieces:
- [app.config.ts](D:\Projects\Tms-frontend\src\app.config.ts) configures PrimeNG, router, animations, and HTTP interceptors
- [apiEndPoint.ts](D:\Projects\Tms-frontend\src\app\apiEndPoint.ts) contains centralized endpoint constants
- [ApiClientService](D:\Projects\Tms-frontend\src\app\core\api\api-client.service.ts) is the typed shared API wrapper for new service work
- [dynamic-form.component.ts](D:\Projects\Tms-frontend\src\app\shared\dynamic-form\dynamic-form.component.ts) is the shared dynamic JSON-based form engine
- [importPrimeNg.ts](D:\Projects\Tms-frontend\src\app\importPrimeNg.ts) contains the shared PrimeNG import aggregation used by existing areas
- [auth-interceptor.ts.ts](D:\Projects\Tms-frontend\src\auth-interceptor.ts.ts) handles request context headers and HTTP error behavior

## UI and Form Patterns

- PrimeNG is the default UI library for inputs, dialogs, tables, overlays, toasts, and actions
- Ultima theme configuration controls fonts, backgrounds, table heading appearance, and table header colors
- Do not manually override theme-owned table header colors or typography unless there is a clear business requirement
- The project follows a multilingual approach, and some pages already implement localization
- New components and screens should follow the same multilingual pattern from design time and implementation time instead of hardcoding user-visible text
- Keep labels, headings, buttons, table text, helper text, empty states, and validation/user-facing messages localization-ready
- Use AG Grid for complex, data-dense tables
- Use normal reactive forms for stable screen-specific forms
- Use the shared dynamic form system plus master field config for config-driven master forms

Form-related references:
- [AGENTS.md](D:\Projects\Tms-frontend\AGENTS.md)
- [dynamic-form.component.ts](D:\Projects\Tms-frontend\src\app\shared\dynamic-form\dynamic-form.component.ts)
- Booking form implementation in [booking-request-create.component.ts](D:\Projects\Tms-frontend\src\app\pages\booking-request\booking-request-create\booking-request-create.component.ts)

## Development Notes

- TypeScript strict mode is enabled
- Path alias `@/*` maps to `src/app/*`
- New code should prefer typed services, shared endpoint definitions, and feature-local organization
- Preserve existing business logic in shared form and table infrastructure unless the task explicitly requires changing it
- Before changing shared dynamic-form behavior, review downstream impact on add, edit, view-only, dependent dropdown, linked field, and tabular flows

## Documentation

Additional project structure notes live in [docs/architecture.md](D:\Projects\Tms-frontend\docs\architecture.md).

If README and implementation ever disagree, treat the codebase and [AGENTS.md](D:\Projects\Tms-frontend\AGENTS.md) as the current source of truth and update the docs accordingly.
