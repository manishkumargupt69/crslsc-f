# AGENTS.md — CLSRC Frontend

## Environment Setup
- Node.js 20+ required
- Run `npm install` before executing any commands
- Standard package manager: `npm`

## Commands
- Dev Server: `npm start`
- Production Build: `npm run build`
- Unit Tests: `npm test`
- Code Formatting: `npm run format`
- Pre-verification: `npm run build` must pass with 0 TypeScript and lint errors before finalizing any task.

---

## Project Summary & Modern Stack
- **Framework**: Angular 22 SPA (Standalone by default, Signal-First Architecture, Strict TypeScript)
- **UI & Theme**: PrimeNG 22 (Aura preset), PrimeIcons, Tailwind CSS (utility layout only)
- **Grid Engine**: AG Grid (Server-backed for dense data grids)
- **State & Reactivity**: Native Angular Signals (`signal()`, `computed()`, `input()`, `output()`, `viewChild()`), RxJS 7 for async data streams
- **Change Detection**: `ChangeDetectionStrategy.OnPush` throughout, Zoneless-compatible
- **Form Architecture**: Angular Reactive Forms + Universal Form Shell & Field Wrappers
- **Localization**: Translation Service with IndexedDB persistence (0 network overhead)

---

- Routes: `src/app.routes.ts`
- Route Endpoints Dictionary: `src/app/routeEndPoint.ts`
- App Config & Providers: `src/app.config.ts`
- API Endpoints Dictionary: `src/app/apiEndPoint.ts`
- Core Singletons & Stores: `src/app/core/` (Auth, Guards, Interceptors, API Client, Stores: SessionStore, IndexedDbStore)
- Universal Form Shell: `src/app/shared/components/form-shell/form-shell.component.ts`
- Universal Form Field: `src/app/shared/components/form-field/form-field.component.ts`
- Master List Engine: `src/app/shared/components/master-list/master-list.component.ts`
- Dynamic Form Engine: `src/app/shared/components/dynamic-form/dynamic-form.component.ts`
- Feature Master Pages: `src/app/pages/`
- TS Config & Path Aliases: `tsconfig.json` (`@core`, `@layout`, `@shared`, `@pages`, `@env`, `@/*`)
- Architecture & Folder Standards: `docs/architecture-and-folder-structure.md`
- Multilingual Framework Architecture: `docs/i18n-framework.md`
- Docs: `docs/`

---

## 1. Core Architectural & Modern Angular 22 Rules
- **Signal-First Component APIs**: Use modern Angular 22 Signal APIs:
  - Use `input()` and `output()` instead of legacy `@Input()` and `@Output()` decorators.
  - Use `viewChild()` instead of legacy `@ViewChild()`.
  - Use `model()` for two-way bindings where applicable.
- **Strict Separation of Concerns**: Controllers/components handle presentation only; domain business logic resides in feature services.
- **Dependency Injection**: Use modern `inject()` syntax in all services, guards, and components.
- **Zero Hardcoded Endpoints**: All API routes must use `environment.baseUrls` and `apiEndPoint.ts`.
- **Global Header Handling**: Never pass `Authorization`, `companyId`, or `branchId` manually; `AuthInterceptor` must handle all headers globally.

---

## 2. State Management: Service with Signals (No Classic Redux)
- **Zero Classic Redux Boilerplate**: Do NOT use classic NgRx Redux (Actions, Reducers, Effects, Selectors) for session or master state.
- **Service with Signals Pattern**: All shared global state (authenticated user profile, active company, active client, active branch, permissions, theme settings) MUST be managed in root services using native Angular Signals.
- **Encapsulation**: State signals must remain private (`private readonly _user = signal(...)`); expose only `asReadonly()` signals and explicit state mutation methods (`setUser()`, `clearSession()`).
- **Single Source of Truth**: Components, interceptors, and guards must read state directly from signal stores; never duplicate shared state in local component properties.

---

## 3. UI Reusability: Universal Form Shell & Field Wrappers
To eliminate boilerplate markup across individual feature forms, follow these strict component wrapper rules:

### A. Universal Form Wrapper (`<app-form-shell>`)
- Every standard reactive form screen MUST be wrapped inside `<app-form-shell>`.
- **Automated Capabilities**:
  - Responsive card container and consistent layout grid.
  - Form header with title, subtitle, back navigation, and mode badge (`Add`, `Edit`, `View Only`).
  - Sticky bottom action bar with Save/Submit, Cancel, and Reset buttons.
  - Automatic `[loading]` and `[disabled]` binding on submit buttons during active API calls.
  - Dirty form checking: triggers an unsaved-changes confirmation dialog if the user leaves while the form is dirty.
- **Rule**: Never manually write `<div class="card">`, `<div class="dynamic-form-sticky-actions">`, or PrimeNG submit/cancel buttons inside feature form templates. Feature templates must contain only the form grid and input controls.

### B. Universal Field & Error Wrapper (`<app-form-field>`)
- Form inputs MUST be wrapped inside `<app-form-field [control]="form.controls.fieldName" label="translation.key">`.
- **Automated Capabilities**:
  - Automatically resolves and renders translated label text.
  - Automatically displays the red asterisk (`*`) when the control has `Validators.required`.
  - Automatically inspects control validation errors (`required`, `email`, `minlength`, `maxlength`, `pattern`) and renders the `<small class="p-error">` block when touched.
- **Rule**: Never write manual `<label>` or repeated `*ngIf="form.get('...')?.hasError('...')"` error blocks in feature form templates.

### C. Master Form State Composable (`createMasterFormState`)
- Standard master form controllers must use the shared `createMasterFormState` utility to manage:
  - `mode = signal<'add' | 'edit' | 'view'>('add')`
  - `isSubmitting = signal<boolean>(false)`
  - `isReadOnly = computed(() => mode() === 'view')`
  - Automated `form.markAllAsTouched()` execution on failed validation.

---

## 4. Backend Load & API Minimization Rules
- **Strict API Call Flow**: `Component` ➔ `Feature Service` ➔ `ApiClientService`.
  - Zero direct `HttpClient` calls in controllers or components.
  - Endpoint constants must be imported only in services, never in components.
- **Client-Side Lookup Caching**:
  - Static and semi-static master datasets (Quick Codes, Roles, Statuses, Country/State lists) MUST be cached in memory or `sessionStorage` with a 15–30 minute TTL.
  - Screens must never re-query the backend for unchanged lookup options during the same session.
- **Table Settings Caching**:
  - Column configurations fetched for `<app-master-list>` must be cached in `sessionStorage` by `tableKey`.
- **Search & Autocomplete Debouncing**:
  - Every search bar, autocomplete, or filter input must pipe through `debounceTime(350)` and `distinctUntilChanged()` before dispatching an HTTP request.
- **Request Deduplication**:
  - Shared concurrent queries must use `shareReplay(1)` to prevent firing identical simultaneous HTTP requests.
- **Prevent Duplicate Submissions**:
  - All submit/save action buttons must bind `[loading]="isSubmitting"` and `[disabled]="isSubmitting"` to eliminate duplicate POST/PUT requests from rapid clicks.
- **Auto-Cancellation**:
  - Cancel abandoned in-flight requests on component destroy using `takeUntilDestroyed()` or `switchMap`.
- **Minimal Response Mapping**:
  - Map and store only the fields required by the UI; avoid binding raw backend payload objects directly to component state.

---

## 5. Performance & Bundle Optimization Rules
- **Single Font Family**:
  - Load only `@fontsource/inter` (weights 400, 500, 600, 700) in `angular.json`.
  - Never load multiple font packages or unused web font weights.
- **Dynamic Imports for Heavy Libraries**:
  - Heavy third-party packages (`xlsx`, `exceljs`, `jspdf`, `jspdf-autotable`, `chart.js`, `quill`, `leaflet`) MUST be loaded on-demand via `const lib = await import('...')` inside action handlers. Never import them at the file root.
- **Granular PrimeNG Imports**:
  - In standalone components, import only the specific PrimeNG modules used in that template (e.g., `[ButtonModule, TableModule, SelectModule]`). Do not import monolithic barrel modules.
- **Virtual Scrolling for Dropdowns**:
  - For PrimeNG Select or MultiSelect expected to contain >50 records, enable `[virtualScroll]="true"` and `[virtualScrollItemSize]="38"`.
- **Change Detection**:
  - All new presentational and feature components MUST use `ChangeDetectionStrategy.OnPush`.

---

## 6. Multilingual & Localization Rules (TMS-Standard Signals + IndexedDB Architecture)
The multilingual system follows the exact architecture of `tms-frontend` under `src/app/core/i18n`:

### A. Core Architecture & Modules
- **Default Dictionary (`default-language.ts`)**: Defines the strongly typed English fallback dictionary (`DEFAULT_LANGUAGE`), nested root sections (`buttons`, `label`, `placeholder`, `errorMessages`, `dialogs`, `tooltips`, `navbar`, `common`, `auth`, `info`, `tabs`, `group`), and default language code (`'en'`).
- **Safe Merging (`deep-merge-language.util.ts`)**:
  - `sanitizeLanguagePayload()` accepts only recognized dictionary sections and safely normalizes nested objects, dot-notated keys (`"buttons.save"`), and flat keys (`"save"`).
  - Merges translated string values over English defaults without destructive overrides. Any missing or malformed keys retain their baseline English text.
- **Runtime State & Lookup (`TranslationService`)**:
  - Holds active language code and active dictionary in native Angular signals (`dictionary = signal(...)`).
  - Resolves dot-separated keys (`buttons.save`), supports interpolation parameters (`{count}`, `{name}`), and returns fallback or default English value when keys are missing.
  - Changing language updates the UI in-place without triggering full page reloads.
- **Offline Persistence (`indexeddb-store.service.ts`)**:
  - Persists dictionaries (`languages`), menus (`language_menus`), and active language code (`meta`) in IndexedDB.
  - Once hydrated, language resolution requires 0 network calls.
- **Startup Pre-Bootstrap Hydration (`src/app.config.ts`)**:
  - `provideAppInitializer` calls `TranslationService.initLanguage()` before Angular mounts the root component to eliminate raw-key flickering.
- **Role-Scoped Menu Caching (`MenuService`)**:
  - Sidebar menus vary by user role and are stored separately from UI labels.
  - Cached in IndexedDB with a composite key: `menu_${roleId}_${langCode}` so roles never share or corrupt translated menu structures.

### B. Directives & Notification Services
- **Reactive Directives**:
  - `[appTranslate]`: In-place text translation reacting to dictionary signal changes.
  - `[appPlaceholder]` / `[appTranslatePlaceholder]`: Input placeholder attribute translation.
  - `[appTooltipTranslate]` / `[appTranslateTooltip]`: PrimeNG tooltip text translation.
  - `[appTitleTranslate]` / `[appTranslateTitle]`: HTML title attribute translation.
- **Notifications & Dialogs**:
  - Toast messages MUST use `NotificationService` (or `TranslationService.translate()`) for translated summaries and details.
  - Confirmation and error dialogs must use translation keys.

### C. Topbar Language Switch Lifecycle
- Topbar retrieves supported languages from login metadata (`languageData`).
- On selection, it normalizes the language code, immediately applies cached dictionary/menu for snappy UX, and calls backend `auth/change-language` with `{ langCode }`.
- On API success, sanitized `uiLabels` are persisted to IndexedDB and merged into `TranslationService`.
- Translated role menu is persisted under `menu_${roleId}_${langCode}` and applied to `MenuService`.
- Cross-tab updates are broadcast by `TranslationService` via `BroadcastChannel` or `storage` events.

### D. Strict Prohibitions & Standards
- ❌ **Zero Hardcoded Strings**: No user-visible strings (labels, placeholders, buttons, toasts, tooltips, validation messages, dialog headers, empty states) may be hardcoded in HTML or TypeScript.
- ❌ **No Legacy Pipes**: Do not use legacy impure translation pipes; use reactive directives (`[appTranslate]`), `TranslationService` signals, or helper functions.
- ❌ **Always Provide English Fallback**: Every key referenced in templates or TypeScript must exist in `default-language.ts` first.
- See full documentation in `docs/i18n-framework.md`.

---

## 7. Master List & CRUD Rules
- **Standardized List View**: Use `<app-master-list>` (`src/app/shared/master-list.component.ts`) for all standard CRUD list pages.
- **Dynamic Columns**: Table columns and preferences must load from the backend table-settings API using a unique, stable `tableKey` (e.g., `CLIENT-MASTER`, `QUICK-CODE`).
- **Feature Component Scope**: List components own data fetching, permissions, filters, export triggers, and toolbar actions only.
- **Unified Form Routing**: Add, edit, and view operations must route to a single shared form page, passing navigation state (`initialValue`, `returnUrl`, `viewOnly`) protected by `FormAccessGuard`.
- **AG Grid Standards**:
  - Grid column definitions must be strongly typed with `ColDef` or `GridOptions`.
  - Keep cell renderers lightweight; extract complex rendering logic into dedicated helper functions or presentational components.
  - Server-backed pagination must be used for data-dense tables.

---

## 8. Forms & Dynamic Form Engine Rules
- Standard reactive forms: use Angular `ReactiveFormsModule` with typed form controls.
- Dynamic forms: metadata-driven forms must reuse `src/app/shared/dynamic-form/dynamic-form.component.ts` via `MasterFieldConfigService`.
- Form schemas fetched from backend must be cached locally to prevent redundant fetches on modal re-opens.
- Use `FormArray` for repeating rows or nested tabular data; avoid loose array mutations.
- Dynamic form engine changes must be backward-compatible and tested in add, edit, view-only, dependent-dropdown, and tabular modes.

---

## 9. PrimeNG & Theme Rules
- Default to PrimeNG components for inputs, dialogs, toasts, date pickers, and selectors.
- Theme is Ultima on Aura: never override theme-owned colors, table header backgrounds, or fonts using ad-hoc CSS or `!important`.
- Use `app-lazy-dropdown` only when dropdown options are loaded from an API. Use standard PrimeNG `p-select` for hardcoded/static option lists.
- Dialogs and toasts must use root singleton services (`ConfirmationService`, `MessageService`); do not declare `<p-confirmDialog>` in feature templates.

---

## 10. Centralized Route & Folder Architecture Standards
- **Zero Hardcoded Routes**: All router definitions, navigation triggers, and link generators must strictly use `ROUTE_ENDPOINTS` from `src/app/routeEndPoint.ts`.
- **Unified Shared Components**: All common/shared UI components (`topbar`, `sidebar`, `breadcrumb`, `footer`, `dynamic-form`, `master-list`, `form-shell`, `form-field`, `lazy-dropdown`) MUST reside together inside `src/app/shared/components/`.
- **Dedicated Folders for Components**: Every feature form and list component must reside in its own dedicated folder (e.g. `list/` and `form/`).
- **No Duplicate Components or Multi-Rendering**:
  - Components must exist in exactly one canonical location.
  - Never create duplicate root re-export files (like duplicate `master-list.component.ts`) that cause multiple imports or triple rendering.
- **UI Hierarchy Alignment**:
  - `pages/masters/global/` mirrors the 16 Global Masters in the navigation bar.
  - `pages/masters/geo/` mirrors the 8 Geographic Masters in the navigation bar.
- **Parameterized URL ID (`/form/:id`)**:
  - Form edit and view routes must include the unique entity `:id` parameter (e.g. `/masters/global/quick-codes/form/:id`).
  - Copy-pasting, bookmarking, or refreshing the URL must load that exact record directly.
- **`[id]` Subfolder Convention**:
  - Form folders supporting parameterized routes must include a `[id]/` subfolder to clearly indicate dynamic route handling.

---

## 11. Strict Prohibitions (DO NOT)
- ❌ Do NOT use classic Redux (NgRx actions/reducers/selectors).
- ❌ Do NOT call `HttpClient` directly from controllers or components.
- ❌ Do NOT hardcode route strings or URLs in components or templates; use `ROUTE_ENDPOINTS`.
- ❌ Do NOT hardcode user-visible strings in HTML or TypeScript.
- ❌ Do NOT write manual action button bars or card boilerplate in feature forms; use `<app-form-shell>`.
- ❌ Do NOT write manual validation error blocks for standard inputs; use `<app-form-field>`.
- ❌ Do NOT create duplicate re-export files that lead to multiple declarations or triple rendering.
- ❌ Do NOT create loose form components outside dedicated feature folders.
- ❌ Do NOT navigate to edit/view forms without embedding the entity `:id` in the URL.
- ❌ Do NOT import heavy export libraries (`xlsx`, `jspdf`, etc.) at the top of shared files.
- ❌ Do NOT load more than one font family in `angular.json`.
- ❌ Do NOT bypass shared permission guards or authorization interceptors.
- ❌ Do NOT introduce untyped API payloads or unconstrained `any` types.

---

## 12. Verification Checklist (Run Before Every Commit)
- [ ] `npm run build` passes with zero TypeScript or lint errors.
- [ ] `npm test` passes for modified components and services.
- [ ] All user-visible strings use translation keys with fallback entries present.
- [ ] All navigation URLs and routes reference `ROUTE_ENDPOINTS`.
- [ ] Presentational and feature components declare `ChangeDetectionStrategy.OnPush`.
- [ ] Shared state is managed via Signal stores (no classic Redux).
- [ ] Form templates use `<app-form-shell>` and `<app-form-field>`.
- [ ] API calls are routed through dedicated services via `ApiClientService`.
- [ ] Submit buttons bind `[loading]` state to prevent double-submit.
- [ ] Search and filter inputs implement debouncing (`debounceTime(350)` + `distinctUntilChanged()`).
- [ ] No extra font packages or global theme overrides were introduced.
