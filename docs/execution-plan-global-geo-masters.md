# Execution Prompt & Master Plan: Global & Geo Masters Suite

> **Target Project**: CSRLSC Frontend (`c:\Users\Abc\Documents\CLSRC`)  
> **Reference Baseline**: TMS Frontend (`c:\Users\Abc\Documents\APML\Tms-frontend`)  
> **Framework & Standards**: Angular 22 Standalone, Signal-First Architecture, AG Grid v36, PrimeNG 22 Aura Preset, `AGENTS.md` Strict Compliance

---

## 1. Executive Summary & Prompt Objective

This document serves as both the **authoritative master plan** and the **ready-to-feed system prompt** for implementing and maintaining the complete suite of master forms under the **Global** and **Geo Master** sections in the CSRLSC logistics portal.

### Primary Directives & Golden Architectural Laws
1. **Strict Angular 22 & AGENTS.md Compliance**: Signal-first APIs (`signal()`, `computed()`, `input()`, `output()`, `viewChild()`), `ChangeDetectionStrategy.OnPush`, zero classic Redux (no NgRx actions/reducers).
2. **Form Complexity Segregation (Dynamic vs Static Mandate)**:
   - ⚡ **Dynamic Forms (`<app-dynamic-form>`)**: Strictly reserved for **lightweight, small forms with a small number of standard input fields** (text, number, select, date, switch, textarea, simple multiselect).
   - 🛠️ **Static Forms (Dedicated Components)**: **Any form that contains an embedded child table/grid inside the Add/Edit form (e.g. Company Master with GST Details table, Branch Master, Customer Contract with pricing matrix, etc.) MUST NEVER be made dynamic.** If previously modeled as dynamic, it MUST be implemented as a dedicated static component wrapped in `<app-form-shell>` and `<app-form-field>`.
   - **Dynamic Form Engine Purity**: The dynamic form engine contains **zero table logic** and zero `FormArray` repeating row code.
3. **Zero Infinite Loops (Reactivity Guard)**: All side effects inside constructor `effect()` blocks MUST be wrapped in `untracked(() => { ... })` and guarded with memoized instance variables (`lastAppliedSchema`, `lastPatchedValue`, `lastAppliedMode`) to prevent main-thread freezing and browser deadlocks.
4. **Zero Hardcoded Master Preset Lists**: Dropdown options for dynamic master entities (Code Types, Countries, States, Cities, Statuses, Roles, Departments) MUST be loaded dynamically from the backend search APIs (`type: 'dynamic'`).
5. **Universal Dropdown Option Auto-Inclusion**: When a dropdown control holds an active value that has not yet loaded or is missing from options, `getFieldOptions()` must auto-prepend `{ label: currentVal, value: currentVal }` so PrimeNG `<p-select>` never displays blank placeholders (`Select Code Type`) in View/Edit modes.
6. **Dynamic Backend Table Settings Only (No Hybrid Columns)**: List column definitions must strictly originate from backend table settings via `tableKey`. The component markup must never hardcode columns. Stale or corrupted local storage caches must auto-heal.
7. **Unified Form Shell & Field Wrapper**: All forms (both dynamic and static) must be wrapped in `<app-form-shell>` and use `<app-form-field>`. Feature templates contain only input controls and layouts; card boilerplate, title headers, and bottom sticky action buttons are managed by the shell.
8. **Exact TMS Endpoints & Contracts**: All API calls must route through dedicated feature services to `ApiClientService`, utilizing exact endpoint strings from `src/app/apiEndPoint.ts` matching `Tms-frontend/src/app/apiEndPoint.ts`.
9. **Dual-Layer Back Navigation Safety**: All form wrappers must forward `[backUrl]="returnUrl()"` through to `<app-form-shell>` to eliminate dual navigation race conditions between Angular Router and `window.history.back()`.
10. **Zero Hardcoded Strings & Semantic Form Titles**: All user-visible strings must exist in `src/app/core/i18n/default-language.ts`. Form headers must use entity names (`label.<entity>`) alongside the shell mode badge (`[View Only]`, `[Edit Mode]`, `[New Record]`). Never use raw action verbs like `buttons.view` as titles.
11. **UI Uniformity & Layout Fit**: Fixed header, fixed sidebar, fixed footer, single-screen fit at 100% zoom. All primary action buttons must share the brand reddish-orange styling (`--app-btn-bg: #ea580c`). AG Grid headers must maintain high-contrast crisp text (`#f8fafc` on `#1e293b`).

---

## 2. Complete Master Inventory & Exact TMS Endpoints

### A. Global & Admin Master Forms Suite

| # | Master Screen | List Route | Form Route | Table Key | Form Architecture | Exact TMS Endpoints (`src/app/apiEndPoint.ts`) |
|---|---|---|---|---|---|---|
| **1** | **Quick Code** | `/masters/quick-codes` | `/masters/quick-codes/form` | `QUICK-CODE` | ⚡ **Dynamic** | `GET_ALL`: `quick/search-generalCode`<br>`ADD`: `quick/add-generalCode`<br>`UPDATE`: `quick/update-generalCode`<br>`DELETE`: `quick/delete-generalCode`<br>`GET_DETAIL`: `quick/details-generalCode`<br>`UPSERT_ALIAS`: `quick/upsert-alias`<br>`CODETYPE_ALL`: `codeType/search-codeType`<br>`CODETYPE_ADD`: `codeType/add-codeType` |
| **2** | **Client Master** | `/masters/clients` | `/masters/clients/form` | `CLIENT-MASTER` | ⚡ **Dynamic** *(Basic Info)* | `GET_ALL`: `client/search-client`<br>`ADD`: `client/add-Client`<br>`UPDATE`: `client/update-client`<br>`DELETE`: `client/delete-client`<br>`GET_DETAIL`: `client/details-client`<br>`STATUS`: `client/active-inactive-client`<br>`UPLOAD_LOGO`: `client/upload-logo` |
| **3** | **Department Master** | `/masters/departments` | `/masters/departments/form` | `DEPARTMENT-MASTER` | ⚡ **Dynamic** | `GET_ALL`: `department/search-department`<br>`ADD`: `department/add-department`<br>`UPDATE`: `department/update-department`<br>`DELETE`: `department/delete-department`<br>`GET_DETAIL`: `department/details-department` |
| **4** | **Role Master** | `/settings/roles` | `/settings/roles/form` | `ROLE-MASTER` | ⚡ **Dynamic** | `GET_ALL`: `role/search-role`<br>`ADD`: `role/add-role`<br>`UPDATE`: `role/update-role`<br>`DELETE`: `role/delete-role`<br>`GET_DETAIL`: `role/details-role`<br>`GET_MAP`: `roleComponent/search-roleComponent`<br>`SAVE_MAP`: `roleComponent/save-roleComponent` |
| **5** | **Inventory Status** | `/masters/inventory-statuses` | `/masters/inventory-statuses/form` | `INVENTORY-STATUS` | ⚡ **Dynamic** | `GET_ALL`: `inventoryStatus/search-inventoryStatus`<br>`ADD`: `inventoryStatus/add-inventoryStatus`<br>`UPDATE`: `inventoryStatus/update-inventoryStatus`<br>`DELETE`: `inventoryStatus/delete-inventoryStatus`<br>`GET_DETAIL`: `inventoryStatus/details-inventoryStatus` |
| **6** | **Stock Status** | `/masters/stock-statuses` | `/masters/stock-statuses/form` | `STOCK-STATUS` | ⚡ **Dynamic** | `GET_ALL`: `stockStatus/search-stockStatus`<br>`ADD`: `stockStatus/add-stockStatus`<br>`UPDATE`: `stockStatus/update-stockStatus`<br>`DELETE`: `stockStatus/delete-stockStatus`<br>`GET_DETAIL`: `stockStatus/details-stockStatus` |
| **7** | **Menu Permission** | `/settings/menu-permissions` | `/settings/menu-permissions/form` | `MENU-PERMISSION` | ⚡ **Dynamic** | `GET_ALL`: `componentDefaultPermission/search-defaultPermission`<br>`ADD`: `componentDefaultPermission/add-defaultPermission`<br>`UPDATE`: `componentDefaultPermission/update-defaultPermission`<br>`DELETE`: `componentDefaultPermission/delete-defaultPermission`<br>`GET_DETAIL`: `componentDefaultPermission/details-defaultPermission` |
| **8** | **Company Master** | `/masters/company` | `/masters/company/form` | `COMPANY-MASTER` | 🛠️ **Static** *(Has GST Details Table)* | `GET_ALL`: `company/search-company`<br>`ADD`: `company/add-company`<br>`UPDATE`: `company/update-company`<br>`DELETE`: `company/delete-company`<br>`GET_DETAIL`: `company/details-company` |
| **9** | **Branch Master** | `/masters/branches` | `/masters/branches/form` | `BRANCH-MASTER` | 🛠️ **Static** *(Multi-section addresses & GST)* | `GET_ALL`: `branch/search-branch`<br>`ADD`: `branch/add-branch`<br>`UPDATE`: `branch/update-branch`<br>`DELETE`: `branch/delete-branch`<br>`GET_DETAIL`: `branch/details-branch` |
| **10** | **User Master** | `/settings/users` | `/settings/users/form` | `USER-MASTER` | 🛠️ **Static** *(Multi-tab roles & branch mappings)* | `GET_ALL`: `user/search-user`<br>`ADD`: `user/add-user`<br>`UPDATE`: `user/update-user`<br>`DELETE`: `user/delete-user`<br>`GET_DETAIL`: `user/details-user`<br>`UPDATE_STATUS`: `user/active-inactive-user` |
| **11** | **DocType Category** | `/masters/doc-types` | `/masters/doc-types/form` | `DOC-TYPE` | 🛠️ **Static** *(Custom file category & upload rules)* | `GET_ALL`: `documentType/search-documentType`<br>`ADD`: `documentType/add-documentType`<br>`UPDATE`: `documentType/update-documentType`<br>`DELETE`: `documentType/delete-documentType`<br>`GET_DETAIL`: `documentType/details-documentType` |
| **12** | **Menu Master** | `/masters/menus` | `/masters/menus/form` | `MENU-MASTER` | 🛠️ **Static** *(Custom component tree)* | `GET_ALL`: `component/search-component`<br>`ADD`: `component/add-component`<br>`UPDATE`: `component/update-component`<br>`DELETE`: `component/delete-component`<br>`GET_DETAIL`: `component/details-component` |
| **13** | **Role Menu Mapping** | `/settings/role-menu-mapping` | Matrix Modal | `ROLE-MENU-MAP` | 🛠️ **Static** *(Interactive permission matrix)* | `GET_ALL`: `roleComponent/search-roleComponent`<br>`SAVE`: `roleComponent/save-roleComponent`<br>`GET_ROLES`: `role/search-role`<br>`GET_COMPONENTS`: `component/search-component` |
| **14** | **API Module** | `/masters/api-modules` | `/masters/api-modules/form` | `API-MODULE` | ⚡ **Dynamic** | `GET_ALL`: `apiModule/search-apiModule`<br>`ADD`: `apiModule/add-apiModule`<br>`UPDATE`: `apiModule/update-apiModule`<br>`DELETE`: `apiModule/delete-apiModule`<br>`GET_DETAIL`: `apiModule/details-apiModule` |
| **15** | **Access Management**| `/settings/access-management` | `/settings/access-management/form` | `ACCESS-MANAGEMENT` | 🛠️ **Static** *(API Module & Table access matrix)* | `GET_ALL`: `accessManagement/search-accessManagement`<br>`ADD`: `accessManagement/add-accessManagement`<br>`UPDATE`: `accessManagement/update-accessManagement`<br>`DELETE`: `accessManagement/delete-accessManagement`<br>`TABLE_ADD`: `accessManagementTable/add-accessManagementTable` |
| **16** | **Table Settings** | N/A | `/masters/table-setting-form` | N/A | 🛠️ **Static** *(AG Grid Column Layout Configurator)* | `SAVE`: `tableSetting/save-tableSetting`<br>`GET_EFFECTIVE`: `tableSetting/get-effective-setting`<br>`SEARCH`: `tableSetting/search-tableSetting` |

---

### B. Geo Master Sub-Suite (`/masters/geo/...`)

| # | Master Screen | List Route | Form Route | Table Key | Form Architecture | Exact TMS Endpoints (`src/app/apiEndPoint.ts`) |
|---|---|---|---|---|---|---|
| **1** | **Country Master** | `/masters/geo/country` | `/masters/geo/country/form` | `COUNTRY-MASTER` | ⚡ **Dynamic** | `GET_ALL`: `country/search-country`<br>`ADD`: `country/add-country`<br>`UPDATE`: `country/update-country`<br>`DELETE`: `country/delete-country`<br>`GET_DETAIL`: `country/details-country` |
| **2** | **State Master** | `/masters/geo/state` | `/masters/geo/state/form` | `STATE-MASTER` | ⚡ **Dynamic** | `GET_ALL`: `state/search-state`<br>`ADD`: `state/add-state`<br>`UPDATE`: `state/update-state`<br>`DELETE`: `state/delete-state`<br>`GET_DETAIL`: `state/details-state` |
| **3** | **City Master** | `/masters/geo/city` | `/masters/geo/city/form` | `CITY-MASTER` | ⚡ **Dynamic** | `GET_ALL`: `city/search-city`<br>`ADD`: `city/add-city`<br>`UPDATE`: `city/update-city`<br>`DELETE`: `city/delete-city`<br>`GET_DETAIL`: `city/details-city`<br>`FACILITY`: `city/upsert-city-control` |
| **4** | **Postal Code Master** | `/masters/geo/postal-code` | `/masters/geo/postal-code/form` | `POSTAL-CODE` | ⚡ **Dynamic** | `GET_ALL`: `postalCode/search-postalCode`<br>`ADD`: `postalCode/add-postalCode`<br>`UPDATE`: `postalCode/update-postalCode`<br>`DELETE`: `postalCode/delete-postalCode`<br>`GET_DETAIL`: `postalCode/details-postalCode`<br>`FACILITY`: `postalCode/upsert-postalCode-control` |
| **5** | **Region Master** | `/masters/geo/region` | `/masters/geo/region/form` | `REGION-MASTER` | 🛠️ **Static** *(Has dynamic geoType multi-select for States/Cities)* | `GET_ALL`: `region/search-region`<br>`ADD`: `region/add-region`<br>`UPDATE`: `region/update-region`<br>`DELETE`: `region/delete-region`<br>`GET_DETAIL`: `region/details-region` |
| **6** | **Zone Master** | `/masters/geo/zone` | `/masters/geo/zone/form` | `ZONE-MASTER` | 🛠️ **Static** *(Has dynamic geoType multi-select for Regions/States)* | `GET_ALL`: `zone/search-zone`<br>`ADD`: `zone/add-zone`<br>`UPDATE`: `zone/update-zone`<br>`DELETE`: `zone/delete-zone`<br>`GET_DETAIL`: `zone/details-zone` |
| **7** | **Sub-Zone Master** | `/masters/geo/sub-zone` | `/masters/geo/sub-zone/form` | `SUB-ZONE-MASTER` | 🛠️ **Static** *(Has multi-select zones & postal codes)* | `GET_ALL`: `subzone/search-subzone`<br>`ADD`: `subzone/add-subzone`<br>`UPDATE`: `subzone/update-subzone`<br>`DELETE`: `subzone/delete-subzone`<br>`GET_DETAIL`: `subzone/details-subzone` |
| **8** | **Suburb Master** | `/masters/geo/suburb` | `/masters/geo/suburb/form` | `SUBURB-MASTER` | 🛠️ **Static** *(Has multi-select postal codes & city link)* | `GET_ALL`: `suburb/search-suburb`<br>`ADD`: `suburb/add-suburb`<br>`UPDATE`: `suburb/update-suburb`<br>`DELETE`: `suburb/delete-suburb`<br>`GET_DETAIL`: `suburb/details-suburb`<br>`FACILITY`: `suburb/upsert-suburb-control` |

---

## 3. Mandatory Defensive Architecture Rules

### Rule 1: Form Architecture Segregation (The Embedded Table Mandate)
- **Forms with embedded tables/grids (e.g. Company Master with GST Details table) MUST NEVER be built using `<app-dynamic-form>`.**
- **Static Feature Forms**: Build a dedicated standalone component (`<name>-form.component.ts`), wrapped in `<app-form-shell>` and `<app-form-field>`.
- **Dynamic Forms**: Strictly reserved for small/simple forms with standard inputs and no child tables.

### Rule 2: Angular 22 `effect()` Infinite Loop Immunity
- **Never** read a signal that you write to within the same `effect()`.
- **Never** invoke methods that trigger synchronous signal writes or control state resets inside an `effect()` without wrapping them in `untracked(() => { ... })`.
- **Always** memoize signal inputs using instance variables (`lastAppliedSchema`, `lastPatchedValue`, `lastAppliedMode`).

### Rule 3: Universal Dropdown Option Integrity & Async Auto-Inclusion
- In PrimeNG `<p-select>`, when `option.value === control.value` cannot be found in `[options]`, PrimeNG defaults to the placeholder text.
- To prevent this:
  1. Dropdowns must use dynamic search APIs (`type: 'dynamic'`).
  2. `getFieldOptions(fieldName)` must dynamically inspect `this.form.get(fieldName)?.value`. If a non-empty value exists and is absent from `options`, it must automatically prepend `{ label: String(val), value: val }`.
  3. In `patchInitialValues()`, normalize common backend field aliases (`codeType`, `codeTypeName`, `generalCodeType`, `type`).

### Rule 4: Dynamic Table Settings Exclusivity (No Hardcoded Columns)
- Table columns must **never** be hardcoded in list component markup (`[columnDefs]="cols"` is forbidden in feature templates).
- Master list components only declare `[tableKey]="'TABLE-KEY'"`.
- `<app-master-list>` runs an **auto-heal routine** on initialization to purge stale or falsely hidden primary columns from `sessionStorage`/`IndexedDB`.

### Rule 5: Universal Back-Navigation Linkage
- Every form component using `<app-dynamic-form>` or `<app-form-shell>` must bind `[backUrl]="returnUrl()"`, ensuring single-direction Angular Router transitions.

### Rule 6: Semantic Translation Keys
- Form headers must display the entity name (`label.<entity>`). The form shell renders the mode badge (`[View Only]`, `[Edit Mode]`, `[New Record]`).

### Rule 7: AG Grid Destruction Safety
- Guard all `gridApi` access with `if (this.gridApi && !this.gridApi.isDestroyed())`. Use `takeUntilDestroyed()` on all observables.

---

## 4. Phased Implementation Roadmap

### Phase 1: Endpoints, i18n & Schema Registry Foundation
1. **Endpoint Constants (`src/app/apiEndPoint.ts`)**: Verify all endpoint dictionaries from Section 2 are exported and strongly typed.
2. **Translation Fallbacks (`src/app/core/i18n/default-language.ts`)**: Register baseline fallback translations for all screen titles, placeholders, tooltips, and dialogs.
3. **Dynamic Form Metadata (`src/app/shared/dynamic-form/master-field-config.service.ts`)**: Register schemas for simple CRUD masters (Quick Code, Department, Statuses, Country, State, City, Postal Code).
4. **Table Settings Registry (`src/app/shared/master-list/table-settings.service.ts`)**: Register default fallback column configurations for all `tableKey`s in `DEFAULT_TABLE_REGISTRY`.

### Phase 2: Simple Dynamic Masters Rollout
1. Quick Codes (`/masters/quick-codes`)
2. Client Master (`/masters/clients` — basic information)
3. Department Master (`/masters/departments`)
4. Inventory & Stock Statuses (`/masters/inventory-statuses`, `/masters/stock-statuses`)
5. Country, State, City, Postal Code (`/masters/geo/...`)

### Phase 3: Static Dedicated Master Forms Implementation
1. **Company Master (`/masters/company`)**: Dedicated component with Basic Info, Address Info, Tax & Registration, and **GST Details table** with add/edit/delete row actions.
2. **Branch Master (`/masters/branches`)**: Dedicated component with multi-section address, GST, and account controls.
3. **User Master (`/settings/users`)**: Dedicated component with user credentials and multi-select role/branch assignment.
4. **DocType Category (`/masters/doc-types`)**: Dedicated component with document category rules and upload constraints.
5. **Region, Zone, Sub-Zone, Suburb (`/masters/geo/...`)**: Dedicated components with dynamic `geoType` selection driving dependent multi-select dropdowns.
6. **Role Menu Mapping (`/settings/role-menu-mapping`)**: Dedicated matrix editor component.
7. **Access Management (`/settings/access-management`)**: Dedicated module/table permission matrix.

### Phase 4: Sidebar Navigation & Route Guards
1. Sidebar Menu Structure matching the navigation hierarchy.
2. Route registrations in `src/app.routes.ts` protected by `authGuard`, `formAccessGuard`, and `unsavedChangesGuard`.

### Phase 5: Production Verification
1. `npm run build`: Must pass with **0 TypeScript and lint errors**.
2. `npm test -- --watch=false`: Must pass 100% of unit tests with zero regressions.
3. Visual Verification: Verify reddish-orange button styling (`#ea580c`), contrast in both themes, fixed shell layout, and responsive single-screen fit.

---

## 5. Emergency Troubleshooting & Self-Correction Tree

| Symptom | Probable Cause | Immediate Diagnostic & Fix |
|---|---|---|
| **Form requires an embedded table (like GST Details)** | Attempted to use `<app-dynamic-form>` for complex child tables. | **Do NOT use dynamic forms for embedded tables.** Build a dedicated static component (`<app-company-form>`) wrapped in `<app-form-shell>` and `<app-form-field>`. |
| **Entire browser tab freezes at 100% CPU when clicking Add, View, or Edit** | Angular Signal `effect()` infinite loop inside `DynamicFormComponent`. | Ensure `untracked()` wraps all calls inside `effect()`. Ensure instance comparison guards (`schema !== lastAppliedSchema`) prevent repeated executions. |
| **Dropdown renders placeholder text (e.g. `Select Code Type`) in View/Edit mode** | Value is missing from options set or options are still loading over the network. | 1. Ensure dropdown uses `type: 'dynamic'`.<br>2. In `getFieldOptions()`, ensure current value is auto-prepended to options.<br>3. In `patchInitialValues()`, ensure backend field aliases are mapped. |
| **Form header displays literal string `buttons.view` or missing key** | `buttons.view` missing from dictionary OR action verb used as page title. | 1. Add `view: 'View'` to `buttons:` in `default-language.ts`.<br>2. Set `pageTitle = computed(() => 'label.<entity>')`. Let form shell badge handle mode. |
| **Clicking Cancel or Back causes erratic routing or cancelled transition** | Dual navigation clash: `<app-form-shell>` fires `window.history.back()` and parent navigates via router. | Pass `[backUrl]="returnUrl()"` through to `<app-dynamic-form>` and `<app-form-shell>`. |
| **Standard column (Description, Status) disappears from table** | Stale cache in `sessionStorage`/`IndexedDB` with `visible: false` due to old inverted boolean bug. | Ensure auto-heal logic runs in `<app-master-list>`: detect falsely hidden columns, clear cache, and reload defaults. |
| **`AG Grid Error: Grid has already been destroyed`** | Asynchronous HTTP response triggered signal effect after user navigated away. | Guard all `gridApi` calls with `if (this.gridApi && !this.gridApi.isDestroyed())`. Add `destroyRef.onDestroy(() => this.gridApi = null)`. |
| **Header text unreadable on dark background** | AG Grid Quartz header theme color collision. | Apply `.ag-header { background: #1e293b !important; }` and `.ag-header-cell-text { color: #f8fafc !important; }` in `src/styles.scss`. |

---

## 6. Strict Pre-Commit Verification Checklist

- [ ] All forms with embedded tables (Company Master, etc.) are built as dedicated static components (NOT dynamic forms).
- [ ] No table logic or `FormArray` repeating rows exist inside `<app-dynamic-form>`.
- [ ] Only simple master forms with small numbers of input fields use `<app-dynamic-form>`.
- [ ] All 15 Global Masters and 8 Geo Masters use exact TMS endpoints from `apiEndPoint.ts`.
- [ ] No direct `HttpClient` calls in components; all data operations flow through feature services to `ApiClientService`.
- [ ] Every list page uses `<app-master-list>` with a stable, unique `tableKey`.
- [ ] Table columns come strictly from backend table settings via `TableSettingsService` (no hardcoded template columns).
- [ ] All form screens bind `[backUrl]="returnUrl()"` to eliminate dual navigation back-stack collisions.
- [ ] All select dropdowns load options dynamically from their respective backend search APIs (`type: 'dynamic'`).
- [ ] `getFieldOptions()` auto-includes active control values missing from dropdown options.
- [ ] Form titles display the entity translation key (`label.<entity>`) alongside the mode badge (`[View Only]`, `[Edit Mode]`, `[New Record]`).
- [ ] Zero un-guarded signal reads/writes inside Angular `effect()` blocks; all side-effects wrapped in `untracked()`.
- [ ] All user-visible strings exist in `src/app/core/i18n/default-language.ts`.
- [ ] All buttons share the unified brand styling (`--app-btn-bg: #ea580c`).
- [ ] `npm run build` completes with 0 errors before push.
- [ ] `npm test -- --watch=false` passes 100% of unit tests.
