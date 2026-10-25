# AGENTS.md — TMS Frontend

## Environment Setup
- Node 20+ required
- Run `npm install` before any other commands

## Commands
- Dev: `npm start`
- Build: `npm run build`
- Test: `npm test`
- Format: `npm run format`
- Verify before finishing any task: build must pass, no new TS errors

## Project Summary
Angular 19 SPA for transport and logistics.
Stack: Angular 19, PrimeNG 19 (Aura + Ultima theme), AG Grid 34, 
RxJS 7, Reactive Forms, Dynamic JSON forms, Tailwind (where present).

## Key Paths
- Feature pages: `src/app/pages`
- Shared/reusable: `src/app/shared`
- Core facades/API: `src/app/core`
- Routes: `src/app.routes.ts`
- App config + theme: `src/app.config.ts`
- PrimeNG imports: `src/app/importPrimeNg.ts`
- API endpoints: `src/app/apiEndPoint.ts`
- Dynamic form engine: `src/app/shared/dynamic-form/dynamic-form.component.ts`
- TS config + path alias: `tsconfig.json` (`@/*` alias enabled)
- Docs: `docs/`

## Core Rules
- Preserve existing business behavior unless the task explicitly changes it
- Prefer small, local changes over broad refactors
- No new `any` types unless truly unavoidable
- Match naming and structure of the surrounding area
- Reuse existing shared infrastructure before creating new helpers
- Use `environment.baseUrls` and `apiEndPoint.ts` — no hardcoded URLs
- No hardcoded auth/company/branch headers in features — use interceptors
- Multilingual: all visible text must be localization-ready, no hardcoded strings
- For every new component, labels, button text, placeholders, helper text, headings, table text, empty states, validation messages, and toast/dialog messages must follow the existing multilingual pattern used in the project

## Multilingual Rules (Copilot and Codex)
- Applies to all AI-generated changes (Copilot and Codex)
- Do not hardcode user-visible text in new components (HTML or TypeScript)
- Use the current multilingual implementation via translation service with store + IndexedDB persistence; do not use or reintroduce the previous pipe-only translation pattern for new implementation work.
- Reuse existing translation keys first; add new keys when needed
- Every multilingual key used in UI, validation, dialogs, toasts, and tooltips must exist in the default language file; add missing default entries as baseline fallback before using the key.
- Implement multilingual-ready labels/messages during initial implementation, not as a post-change cleanup
- For any form (create/edit/view, standard or dynamic), all visible text must come from multilingual keys: labels, placeholders, validation messages, button text, dialog content, tooltips, section/group headers, and tab names.
- Prefer key reuse from existing translation namespaces (for example `label`, `placeholder`, `errorMessages`, `buttons`, `dialogs`, `tooltips`, `group`, `tabs`, `common`, `info`, `auth`, `verification`, `forgotPassword`, `newPassword`) before creating new keys.

## Angular Rules
- Angular 19 patterns throughout
- Strict TypeScript — no regressions
- Prefer standalone components for new UI
- Use `inject()` in new services/components where it fits local style
- `ChangeDetectionStrategy.OnPush` for new presentational components
- Prefer `ChangeDetectionStrategy.OnPush` broadly for feature components where compatible with current behavior.
- Prefer Angular Signals for local reactive state/computed values/effects, and use NgRx store patterns for shared/feature-level state flows.
- For performance-sensitive screens, avoid unnecessary change detection cycles and large object bindings; map to minimal view models and immutable updates.
- Lazy routes, feature-oriented
- Never bypass permission/guard flow

## Forms Rules
- Reactive forms for all new forms
- Standard reactive forms: stable, screen-specific flows
- Dynamic form engine: config/metadata-driven flows only
- Never create a parallel form framework
- One source of truth for form state
- Use `FormArray` for nested collections — no loose array mutation
- Mark all controls touched on failed submit
- Sticky action bars on long forms
- Create/edit/view: one shared form structure with mode toggling
- Form UI and validation copy must be multilingual-key based only; avoid hardcoded strings in templates, validators, toast messages, and confirm dialogs.

## Dynamic Form Rules
- Reuse `src/app/shared/dynamic-form/dynamic-form.component.ts`
- New dynamic forms go through `MasterFieldConfigService` — no hardcoded schemas in components
- Config changes must be backward-compatible
- Test in add, edit, view-only, dependent dropdown, and tabular modes
- Touching `dynamic-form.component.ts` affects all masters — be additive and safe

## PrimeNG Rules
- Default for all inputs, dialogs, toasts, selectors, date pickers, tables
- Never override theme-owned colors, fonts, table header colors, backgrounds
- Theme is Ultima on Aura — all visual styling must stay compatible
- Reuse `importPrimeNg.ts` in module-based areas; import only used modules in standalone
- Use `app-lazy-dropdown` only when option data is fetched from API. Do not use `app-lazy-dropdown` for fixed/hardcoded option lists.

## AG Grid Rules
- Use for data-dense tables needing sort/filter/pagination/selection/export
- Column defs typed with `ColDef` / `GridOptions`
- No complex business logic in cell renderers — extract to helpers
- Row actions must be permission-aware
- Server-backed pagination when the screen already follows that pattern

## List and CRUD Rules
- For any list/table view or CRUD list page, use `src/app/shared/master-list.component.ts` (`<app-master-list>`) by default.
- Table columns and table settings must come from the table-setting API through `app-master-list`; do not hardcode `columnDefs` in feature list components unless the task explicitly requires a special nonstandard table.
- Use a stable `tableKey` for every list (for example `QUICK-CODE`, `QUESTIONARY-CONFIG`) and ensure backend table settings exist for that key.
- Feature list components should own only data loading, permissions, navigation, selection, delete confirmation, export payloads, and feature-specific toolbar actions.
- Add/edit/view flows should follow the existing master pattern: list page emits toolbar actions, navigates to one shared add/edit/view form page, and passes `initialValue`, `returnUrl`, and `viewOnly` through navigation `info` when `FormAccessGuard` is used.
- Do not build one-off PrimeNG/AG Grid tables for normal CRUD pages when `app-master-list` can support the use case.

## API and Services Rules
- Feature services own domain APIs; shared services for cross-cutting only
- Follow API call flow strictly: controller/component -> feature service -> `ApiClientService`
- No direct API calls from controllers/components (no direct `ApiClientService` or `HttpClient` usage there)
- All endpoints in `src/app/apiEndPoint.ts`
- Import endpoint constants in services only; controllers/components must call service methods
- Typed request/response interfaces close to the feature
- For API responses, map and populate only the required/limited fields from backend payloads; avoid binding full raw payload objects directly to UI/form state.
- Prefer `ApiClientService` for new service work
- No direct `HttpClient` calls in components

## Standard Master Form Architecture (Shipper Pattern Reference)
Whenever creating, modifying, or refactoring a Master Form component (Add/Edit/View), strictly adhere to this non-negotiable contract:

### 1. Navigation & State Handshake
- **Constructor:** Extract navigation info synchronously with zero fallback chains:
  ```typescript
  constructor() {
    const nav = this.router.getCurrentNavigation();
    this.navigationInfo = nav?.extras?.info;
  }
  ```
  Never chain `history.state?.info || history.state || {}` or `sessionStorage`.
- **Mode & Target ID:** The route query parameter `queryParams['id']` is the single source of truth:
  - If `queryParams['id']` exists -> Edit / View mode.
  - If absent -> Add mode.
  - Never check `initialValue?.id` or `routeParams['id']` as fallback.
- **Context & Return:**
  - `this.returnUrl`: Read directly from `this.navigationInfo?.returnUrl`.
  - `this.moduleName` & `this.componentName`: Read directly from `queryParams['moduleName']` and `queryParams['componentName']`. Never fallback to `sessionStorage`.
- **Cancel:** Must be exactly one clean line:
  ```typescript
  onCancel(): void {
    this.router.navigateByUrl(this.returnUrl);
  }
  ```

### 2. Data Hydration (`populateForm` / `patchFormValues`)
- **Single HTTP Request:** The domain service owns `defaultInclude` to fetch all foreign relations in one single call.
- **Direct Assignment:** Assign backend relation objects directly to lazy dropdown variables:
  ```typescript
  this.selectedCountryData = data.country;
  this.selectedStateData = data.state;
  ```
  - NEVER make secondary HTTP calls (`getCountry()`, `getState()`) inside form components.
  - NEVER construct synthetic/mock objects (e.g. `{ id, nameCode: data.countryName }`).
  - NEVER write defensive `typeof ... === 'object'` heuristics.
- **Clean Form Patching:** Direct assignment without defensive `|| null` or `|| ''` clutter.

### 3. UI Controls & Boolean Flags
- **Binary Checkbox Standard:** For all boolean (Yes/No or True/False) flags, ALWAYS use a single binary checkbox with dynamic label:
  ```html
  <div class="flex items-center gap-2 mt-1">
    <p-checkbox id="flag" inputId="flag" formControlName="flag" [binary]="true" [disabled]="viewOnly"></p-checkbox>
    <label for="flag" class="text-sm cursor-pointer select-none">
      {{ form.get('flag')?.value ? t('buttons.yes', 'Yes') : t('buttons.no', 'No') }}
    </label>
  </div>
  ```
  - NEVER render two separate radio buttons for "Yes" and "No".
- **Lazy Dropdowns:** `<app-lazy-dropdown>` natively handles `optionLabel` and `optionValue`. Never write ad-hoc `[responseTransform]` functions with `||` fallback chains when endpoints return standard fields.

## Do Not
- Do not edit or modify `AGENTS.md` under any circumstances unless explicitly and directly instructed by the user.
- Do not introduce multi-tier fallback chains (`a || b || c || d`).
- Do not make secondary API calls inside components to resolve foreign keys or labels.
- Do not use dual radio buttons for simple boolean/binary fields.
- Do not read from `sessionStorage` in components for routing or component context.
- Do not add redundant null coalescing (`|| null`, `|| ''`) in `patchValue`.
- Do not create another form or dynamic-form framework
- Do not bypass shared permission handling
- Do not hardcode backend URLs anywhere
- Do not add global styles for feature-specific problems
- Do not introduce untyped API payloads
- Do not refactor unrelated legacy code within a focused task
- Do not manually color table headers, form backgrounds, or font families

## Pull Request Messages
- Format: `[area]: short description` e.g. `[booking]: fix cargo weight validation`
- Body: what changed, which feature area affected, manual test steps if needed
- Reference any relevant backend API or endpoint change

## Verification Checklist (run before completing any task)
- [ ] `npm run build` passes with no new errors
- [ ] `npm test` passes for affected areas
- [ ] Form validation, read-only, and submit behavior correct
- [ ] Permission-based visibility intact
- [ ] No hardcoded strings (localization-ready)
- [ ] New component labels/messages follow multilingual pattern used in the codebase
- [ ] No theme overrides introduced
- [ ] Dynamic form: tested in add/edit/view if shared engine was touched