# Architecture & Standardized Directory Structure Guide

## 1. Overview & Golden Rules
This document sets the architectural standard for CLSRC frontend development. All future implementations, feature additions, and refactorings must adhere strictly to these principles:

1. **Centralized Endpoints**:
   - **HTTP APIs**: Handled strictly via `src/app/apiEndPoint.ts` (`API_ENDPOINTS`).
   - **Routes & Navigation**: Handled strictly via `src/app/routeEndPoint.ts` (`ROUTE_ENDPOINTS`).
   - *Zero hardcoded URLs or route paths are permitted in components, services, or templates.*
2. **Unified Shared Components**:
   - All reusable and common UI components (`topbar`, `sidebar`, `breadcrumb`, `footer`, `dynamic-form`, `master-list`, `form-shell`, `form-field`, `lazy-dropdown`) reside together inside `src/app/shared/components/`.
3. **Dedicated Folders for Components**:
   - Every form and list component has its own dedicated folder. No loose component files floating at feature module roots.
4. **No Duplicate Files or Re-exports (No Multi-Rendering)**:
   - Components exist in exactly one canonical location. No duplicate root files re-exporting subfolder components (such as duplicate `master-list.component.ts`), which cause multiple declarations or triple rendering.
5. **UI Menu & Folder Structure Alignment**:
   - `pages/masters/global/` mirrors the 16 Global Masters in the sidebar.
   - `pages/masters/geo/` mirrors the 8 Geographic Masters in the sidebar.
6. **URL with Unique ID for Edit/View (`/form/:id`)**:
   - Edit and View URLs must end with the entity ID (e.g. `/masters/global/quick-codes/form/57e8bb09-e24d-40bf-b441-cf52b60c16db`).
   - Direct bookmarking, page refreshing, or sharing this URL directly loads the specific record.
7. **`[id]` Route Representation**:
   - Form folders handling parameterized routes use the `[id]/` subfolder convention for clear identification of dynamic route handling.

---

## 2. Standardized Directory Tree

```
src/
├── app/
│   │
│   ├── apiEndPoint.ts                           # API Endpoints Dictionary (HTTP routes)
│   ├── routeEndPoint.ts                         # ROUTE Endpoints Dictionary (Navigation routes)
│   ├── app.routes.ts                            # Root router configuration
│   ├── app.config.ts                            # Application providers & configs
│   ├── theme.preset.ts                          # PrimeNG Aura design tokens
│   │
│   ├── core/                                    # Singletons & Cross-Cutting Infrastructure
│   │   ├── api/                                 # ApiClientService (Generic HTTP client)
│   │   ├── auth/                                # AuthService, Tokens, Auth Models
│   │   ├── guards/                              # auth.guard, permission.guard, form-access.guard
│   │   ├── i18n/                                # TranslationService, translate pipe/directive
│   │   ├── interceptors/                        # AuthInterceptor
│   │   ├── store/                               # All client-side stores
│   │   │   ├── session.store.ts                 # SessionStore (Signal store for active user/branch)
│   │   │   ├── indexeddb.store.ts               # IndexedDbStoreService (Offline cache & table settings)
│   │   │   ├── local.store.ts                   # LocalStorage / SessionStorage wrappers
│   │   │   └── index.ts                         # Store barrel
│   │   └── index.ts                             # @core barrel export
│   │
│   ├── shared/                                  # Reusable UI & Utilities
│   │   ├── components/                          # ALL COMMON / SHARED COMPONENTS
│   │   │   ├── topbar/                          # Top Header Bar
│   │   │   ├── sidebar/                         # Search bar + 24 canonical masters
│   │   │   ├── breadcrumb/                      # Navigation breadcrumb
│   │   │   ├── footer/                          # App Footer
│   │   │   ├── dynamic-form/                    # Dynamic Form Engine
│   │   │   │   ├── dynamic-form.component.ts
│   │   │   │   ├── dynamic-form.models.ts
│   │   │   │   └── master-field-config.service.ts
│   │   │   ├── master-list/                     # Master AG Grid Component (canonical location)
│   │   │   │   ├── master-list.component.ts
│   │   │   │   ├── master-list.component.html
│   │   │   │   ├── master-list.component.scss
│   │   │   │   └── master-list.models.ts
│   │   │   ├── form-shell/                      # <app-form-shell> Action Bar & Mode Shell
│   │   │   │   ├── form-shell.component.ts
│   │   │   │   ├── form-shell.component.html
│   │   │   │   └── form-shell.component.scss
│   │   │   ├── form-field/                      # <app-form-field> Field wrapper & errors
│   │   │   │   ├── form-field.component.ts
│   │   │   │   └── form-field.component.html
│   │   │   ├── lazy-dropdown/                   # API-driven dropdown wrapper
│   │   │   └── index.ts                         # Components barrel export
│   │   │
│   │   ├── utils/                               # Helper utilities (master-form-state.ts)
│   │   └── index.ts                             # @shared barrel export
│   │
│   └── pages/                                   # All Application Screens & Route Features
│       │
│       ├── auth/                                # Public Auth Pages (No Main Layout)
│       │   ├── login/
│       │   └── forgot-password/
│       │
│       ├── main/                                # MAIN APP SHELL & LAYOUT CONTAINER
│       │   ├── app-layout.component.ts          # Main layout shell (assembles shared components)
│       │   ├── app-layout.component.html
│       │   ├── app-layout.component.scss
│       │   ├── layout.service.ts                # Sidebar collapse / layout toggles
│       │   ├── menu.service.ts                  # Canonical menu definition using ROUTE_ENDPOINTS
│       │   ├── index.ts                         # Layout barrel export
│       │   └── dashboard/                       # Dashboard (Default landing page inside Main)
│       │       ├── dashboard.component.ts
│       │       ├── dashboard.component.html
│       │       └── dashboard.component.scss
│       │
│       └── masters/                             # Master Screens (Mirrors Menu Bar UI 1:1)
│           │
│           ├── global/                          # Global Masters (16 Masters)
│           │   ├── company/
│           │   │   ├── list/                    # List Component in own folder
│           │   │   ├── form/                    # Form Component in own folder
│           │   │   │   └── [id]/                # Route handler for /form/:id
│           │   │   ├── company.service.ts
│           │   │   └── company.routes.ts
│           │   ├── branch/
│           │   ├── quick-codes/
│           │   ├── doctype-category/
│           │   ├── clients/
│           │   ├── roles/
│           │   ├── users/
│           │   ├── menu-master/
│           │   ├── departments/
│           │   ├── cost-centers/
│           │   ├── financial-years/
│           │   ├── document-types/
│           │   ├── inventory-statuses/
│           │   ├── stock-statuses/
│           │   ├── movement-types/
│           │   ├── reasons/
│           │   └── global-masters.routes.ts     # Aggregates /masters/global/*
│           │
│           └── geo/                             # Geo Masters (8 Masters)
│               ├── country/
│               │   ├── list/
│               │   ├── form/
│               │   │   └── [id]/
│               │   └── country.routes.ts
│               ├── state/
│               ├── city/
│               ├── suburb/
│               ├── region/
│               ├── zone/
│               ├── port/
│               ├── terminal/
│               └── geo-masters.routes.ts        # Aggregates /masters/geo/*
```

---

## 3. Centralized Route Endpoints (`src/app/routeEndPoint.ts`)

### Structure Pattern
```typescript
export const ROUTE_ENDPOINTS = {
  AUTH: {
    ROOT: 'auth',
    LOGIN: '/auth/login',
    FORGOT_PASSWORD: '/auth/forgot-password',
  },
  MAIN: {
    ROOT: '',
    DASHBOARD: '/dashboard',
  },
  MASTERS: {
    ROOT: 'masters',
    GLOBAL: {
      QUICK_CODE: {
        PATH: 'quick-codes',
        LIST: '/masters/global/quick-codes',
        FORM: '/masters/global/quick-codes/form',
        EDIT: (id: string | number) => `/masters/global/quick-codes/form/${id}`,
        VIEW: (id: string | number) => `/masters/global/quick-codes/form/${id}?mode=view`,
      },
      // ... all 16 Global Masters
    },
    GEO: {
      COUNTRY: {
        PATH: 'country',
        LIST: '/masters/geo/country',
        FORM: '/masters/geo/country/form',
        EDIT: (id: string | number) => `/masters/geo/country/form/${id}`,
        VIEW: (id: string | number) => `/masters/geo/country/form/${id}?mode=view`,
      },
      // ... all 8 Geo Masters
    }
  }
} as const;
```

### Usage Rules:
- **In Menu / Sidebar**:
  ```ts
  url: ROUTE_ENDPOINTS.MASTERS.GLOBAL.QUICK_CODE.LIST
  ```
- **In Navigation Triggers (Add / Edit / View)**:
  ```ts
  // Add button:
  this.router.navigateByUrl(ROUTE_ENDPOINTS.MASTERS.GLOBAL.QUICK_CODE.FORM);

  // Edit button:
  this.router.navigateByUrl(ROUTE_ENDPOINTS.MASTERS.GLOBAL.QUICK_CODE.EDIT(row.id));
  ```
- **In Route Configs**:
  ```ts
  { path: '', component: QuickCodeListComponent },
  { path: 'form', component: QuickCodeFormComponent },
  { path: 'form/:id', component: QuickCodeFormComponent },
  ```

---

## 4. URL ID Parameterization & Direct Access (`/form/:id`)
When a user opens `/masters/global/quick-codes/form/57e8bb09-e24d-40bf-b441-cf52b60c16db`:
1. The form controller reads `id` from `ActivatedRoute.snapshot.params['id']` (or signal param).
2. If `id` is present, it calls `service.getById(id)` to load the specific entity directly.
3. If query param `mode=view` is present, form renders in read-only view mode; otherwise it renders in edit mode.
4. Copy-pasting or sharing this URL guarantees the exact record opens for any authenticated user.
