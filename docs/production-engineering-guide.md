# Production Engineering Guide & Battle-Tested Architecture
## CLSRC Frontend (Angular 22 + PrimeNG 22 + AG Grid v36)

> **Purpose**: This engineering guide documents all known technical pitfalls, subtle reactive race conditions, theming bugs, and concrete production-grade solutions encountered across the CLSRC codebase. It is designed to be fed directly into new development sessions to ensure zero recurrence of these issues.

---

## 1. System Architecture Baseline

- **Framework**: Angular 22 SPA (100% Standalone components, Signal-first APIs, `ChangeDetectionStrategy.OnPush`, Zoneless-compatible).
- **UI & Theming**: PrimeNG 22 (Aura preset), PrimeIcons, Vanilla SCSS + Tailwind CSS (utility layout only). Universal brand orange button theme (`#ea580c`).
- **Grid Engine**: AG Grid Community v36 (Server/client data grids, decoupled from hardcoded component definitions).
- **Form Architecture**: Universal Form Shell (`<app-form-shell>`), Universal Field Wrapper (`<app-form-field>`), and Dynamic Form Engine (`<app-dynamic-form>`).
- **State & Caching**: Multi-tier cache (Memory ➔ `sessionStorage` ➔ `IndexedDB` ➔ Backend API). Signal-based session store (Zero classic Redux).
- **Routing & Navigation**: Centralized route guards (`AuthGuard`, `FormAccessGuard`, `UnsavedChangesGuard`), unified form navigation with `[backUrl]`.

---

## 2. Catalog of Challenges, Root Causes & Battle-Tested Solutions

---

### Challenge 1: AG Grid v36 & Angular Signal Reactivity (Asynchronous Race Conditions)
#### ⚠️ The Problem
In modern Angular 22 with `OnPush` change detection and Signal inputs (`rowData = input<any[]>([])`), relying solely on template property binding:
```html
<ag-grid-angular [rowData]="rowData()" [columnDefs]="activeColumnDefs()"></ag-grid-angular>
```
causes race conditions. When the backend HTTP API response resolves asynchronously after `(gridReady)` has already fired, the AG Grid virtual scroll DOM does not reliably trigger row recalculation, resulting in blank tables or rows not rendering until user interaction occurs.

#### ✅ The Solution
Use Angular’s native `effect()` in the constructor to imperatively sync with AG Grid’s official `GridApi.setGridOption()`:
```typescript
constructor() {
  // Sync row data reactively when signal updates
  effect(() => {
    const rows = this.rowData();
    if (this.gridApi && !this.gridApi.isDestroyed()) {
      this.gridApi.setGridOption('rowData', rows || []);
    }
  });

  // Sync column definitions reactively
  effect(() => {
    const cols = this.activeColumnDefs();
    if (this.gridApi && !this.gridApi.isDestroyed() && cols.length > 0) {
      this.gridApi.setGridOption('columnDefs', cols);
    }
  });
}
```
*Also in `onGridReady`*: Check if `rowData()` has already resolved prior to grid mounting, and push it immediately.

---

### Challenge 2: Component Destruction & In-Flight HTTP Safety
#### ⚠️ The Problem
If a user rapidly navigates away from a master list while an API request is in-flight, the component and AG Grid instances get destroyed. When the HTTP observable returns, the Angular signal triggers the constructor `effect()`. Calling `gridApi.setGridOption()` on a destroyed grid throws:
`AG Grid Error: Grid has already been destroyed.`

#### ✅ The Solution
1. Always guard all `gridApi` calls with `!this.gridApi.isDestroyed()`:
   ```typescript
   if (this.gridApi && !this.gridApi.isDestroyed()) {
     this.gridApi.setGridOption('rowData', rows || []);
   }
   ```
2. Clean up the instance reference on component destruction:
   ```typescript
   this.destroyRef.onDestroy(() => {
     this.gridApi = null;
   });
   ```
3. Auto-cancel in-flight HTTP requests using `takeUntilDestroyed(this.destroyRef)`.

---

### Challenge 3: Table Settings Column Visibility Bug & Stale Caches ("Some Field Is Not Visible")
#### ⚠️ The Problem
In `table-settings.service.ts`, column visibility was previously mapped from the backend using:
```typescript
// ❌ BUG: Evaluates to false if s.hide and s.visible are undefined!
visible: s.hide === false || s.visible === true
```
When backend APIs or storage objects omitted explicit booleans (e.g. `undefined`, `null`), standard columns (like Description and Status) were marked `visible: false` and saved to `sessionStorage` and `IndexedDB`. The grid subsequently loaded the cached settings and hid those columns.

#### ✅ The Solution
1. **Inverted Boolean Check**: Columns must default to `true` unless explicitly hidden:
   ```typescript
   // ✅ FIX
   const isHidden = s.hide === true || s.visible === false || s.hidden === true || s.isHidden === true;
   visible: !isHidden;
   ```
2. **Universal Auto-Heal in `<app-master-list>`**: Detects stale caches in `sessionStorage`/`IndexedDB` and auto-resets them:
   ```typescript
   const hasFalselyHiddenPrimaryCols = cached.some(
     (c) => (c.field === 'description' || c.field === 'isActive' || c.field === 'status') && c.visible === false
   );
   if (isMissingDefs || hasFalselyHiddenPrimaryCols) {
     await this.tableSettingsService.clearTableSettings(this.tableKey());
     this.activeColumnDefs.set([...defs]);
     return;
   }
   ```

---

### Challenge 4: Preserving User Column Resizing and Ordering
#### ⚠️ The Problem
When dynamic column definitions update (e.g. through search, preferences, or route change), calling `gridApi.setGridOption('columnDefs', cols)` resets user-resized column widths and column ordering back to code defaults.

#### ✅ The Solution
Capture the column state before applying new definitions and reapply it:
```typescript
const currentState = this.gridApi.getColumnState();
this.gridApi.setGridOption('columnDefs', cols);
if (currentState && currentState.length > 0) {
  this.gridApi.applyColumnState({
    state: currentState,
    applyOrder: false, // Preserves user widths and pinning without forcing stale column orders
  });
}
```

---

### Challenge 5: Universal Row Identity (`getRowId`) & Virtual DOM Diffing
#### ⚠️ The Problem
Without `getRowId`, AG Grid destroys and recreates every DOM row node on page change, sort, or data refresh. This causes loss of active row selection, scroll jumps, and noticeable flickering on dense data.

#### ✅ The Solution
Add a universal row identifier to `<app-master-list>` supporting all entity primary keys:
```typescript
readonly rowIdKey = input<string | ((data: any) => string)>('id');

readonly getRowId: GetRowIdFunc = (params) => {
  const custom = this.rowIdKey();
  if (typeof custom === 'function') return custom(params.data);
  const val =
    params.data?.[custom] ??
    params.data?.id ??
    params.data?._id ??
    params.data?.code ??
    params.data?.codeValue ??
    params.data?.roleId ??
    params.data?.branchId ??
    params.data?.userId ??
    params.data?.clientId;
  return val !== undefined && val !== null && String(val).trim() !== ''
    ? String(val)
    : JSON.stringify(params.data);
};
```
Bind `[getRowId]="getRowId"` on `<ag-grid-angular>`.

---

### Challenge 6: Dark and Light Mode High-Contrast Typography & PrimeNG Aura Glitches
#### ⚠️ The Problems
1. **Dark-on-Dark Grid Headers**: The AG Grid Quartz theme had `--ag-header-background-color: #1e293b` (dark navy) while header text was `#0f172a` (dark charcoal), rendering column labels unreadable.
2. **Dark Mode Row Cells**: Row cell text defaulted to dark gray on `#0f172a` rows.
3. **PrimeNG Select White Box Bug**: In `src/app/theme.preset.ts`, `colorScheme.dark.surface.0` was set to `'#ffffff'`. In PrimeNG Aura, `surface.0` is the background color of dropdowns and paginators, causing them to render as solid white rectangles in Dark Mode.

#### ✅ The Solutions
1. Fix Theme Preset in `src/app/theme.preset.ts`:
   ```typescript
   dark: {
     surface: {
       0: '{slate.900}', // Was '#ffffff'
       50: '{slate.800}',
       // ...
     }
   }
   ```
2. Explicit AG Grid High-Contrast Styles in `src/styles.scss`:
   ```scss
   .ag-theme-quartz, .ag-root-wrapper, ag-grid-angular {
     .ag-header {
       background-color: #1e293b !important;
     }
     .ag-header-cell, .ag-header-cell-label, .ag-header-cell-text {
       color: #f8fafc !important; // Crisp white in both themes
       font-weight: 600 !important;
     }
     .ag-cell {
       color: var(--text-color) !important;
     }
     .ag-row {
       background-color: var(--surface-card) !important;
     }
   }
   ```

---

### Challenge 7: Decoupling Column Definitions from Component Markup (Strict Non-Hybrid Approach)
#### ⚠️ The Problem
Hardcoding `[columnDefs]="cols"` in individual list templates creates maintenance divergence and conflicts with backend table settings.
#### ✅ The Solution
List components declare `[tableKey]="'TABLE-KEY'"` only. `<app-master-list>` takes full ownership of loading, caching, auto-healing, and rendering columns through `TableSettingsService`. Default fallback column registries are kept centralized in `table-settings.service.ts` (`DEFAULT_TABLE_REGISTRY`).

---

### Challenge 8: API Payload Property Variations (AG Grid `valueGetter`s)
#### ⚠️ The Problem
Different backend services return variations of key properties (e.g. `codeTypeModule` vs `moduleName`, or `roleName` vs `createdByRole` vs `role`).
#### ✅ The Solution
Implement fallback `valueGetter`s on AG Grid column definitions:
```typescript
{
  field: 'codeTypeModule',
  headerName: 'Module',
  valueGetter: (params) => params.data?.codeTypeModule || params.data?.moduleName || '',
},
{
  field: 'roleName',
  headerName: 'Role',
  valueGetter: (params) => params.data?.roleName || params.data?.createdByRole || params.data?.role || '',
}
```

---

### Challenge 9: Angular 22 Signal `effect()` Infinite Loop & Main-Thread Freeze
#### ⚠️ The Problem
When navigating to a form screen (such as `/masters/quick-codes/form` via Add, View, or Edit), the entire browser tab froze at 100% CPU. Playwright/CDP connections timed out, clicks failed, and the UI became completely unresponsive.

#### 🔍 Root Cause
In `DynamicFormComponent`'s constructor:
```typescript
// ❌ DEADLY INFINITE LOOP PATTERN
effect(() => {
  const schema = this.currentSchema();
  if (schema) {
    this.applySchema(schema); // Calls loadFieldOptions() synchronously
    const values = this.initialValue();
    if (values) this.patchInitialValues(values);
    this.applyMode(this.mode());
  }
});
```
1. Inside `applySchema()`, `loadFieldOptions(field)` was called for dropdown fields.
2. For static options, `dynamicOptionsService.getOptions()` returned a synchronous RxJS `of(items)` Observable.
3. In the synchronous subscriber, `this.optionsMap()` was read to create a new `Map`, and `this.optionsMap.set(nextMap)` was called.
4. Because `this.optionsMap()` was read inside `effect()`, Angular registered `optionsMap` as a **reactive dependency** of that effect!
5. Calling `this.optionsMap.set(nextMap)` immediately marked the effect as dirty.
6. Angular re-executed the effect, which called `applySchema()`, wiped controls, re-read and re-wrote `optionsMap` again, creating an **infinite synchronous/microtask loop**.

#### ✅ The Solution
1. **Wrap all side effects in `untracked()`**:
   ```typescript
   constructor() {
     // 1. Generate form controls ONLY when the schema itself changes
     effect(() => {
       const schema = this.currentSchema();
       if (schema && schema !== this.lastAppliedSchema) {
         this.lastAppliedSchema = schema;
         untracked(() => {
           this.applySchema(schema);
           const values = this.initialValue();
           if (values && Object.keys(values).length > 0) {
             this.patchInitialValues(values);
             this.lastPatchedValue = values;
           }
           const mode = this.mode();
           this.applyMode(mode);
           this.lastAppliedMode = mode;
         });
       }
     });

     // 2. Reactively patch initial values when initialValue signal updates asynchronously
     effect(() => {
       const values = this.initialValue();
       if (
         this.lastAppliedSchema &&
         values &&
         Object.keys(values).length > 0 &&
         values !== this.lastPatchedValue
       ) {
         this.lastPatchedValue = values;
         untracked(() => {
           this.patchInitialValues(values);
         });
       }
     });

     // 3. Reactively update form disabled/enabled state when navigation mode changes
     effect(() => {
       const mode = this.mode();
       if (this.lastAppliedSchema && mode !== this.lastAppliedMode) {
         this.lastAppliedMode = mode;
         untracked(() => {
           this.applyMode(mode);
         });
       }
     });
   }
   ```
2. **Memoize Effects with Instance Guards**:
   `lastAppliedSchema`, `lastPatchedValue`, and `lastAppliedMode` ensure code only runs when the respective input genuinely changes.

---

### Challenge 10: Dropdown Option Mismatches in PrimeNG `<p-select>` (Why Code Type Showed "Select Code Type")
#### ⚠️ The Problem
In View or Edit mode, a dropdown field (e.g., Code Type) rendered as an empty placeholder (`Select Code Type`) even though the underlying database record contained a valid string (e.g. `'Tyre'`).

#### 🔍 Root Cause
In PrimeNG's `<p-select [options]="options">`:
- The component searches `[options]` for an entry where `option.value === control.value`.
- If the schema used a static preset list (e.g., 12 hardcoded strings) or dynamic options were still loading over the network, `'Tyre'` was not found in `options`.
- When PrimeNG finds no matching option, it defaults to rendering the empty placeholder text.

#### ✅ The Solution
1. **Dynamic Backend Fetching**: Never hardcode static option lists for dynamic master lookups. Always configure `options: { type: 'dynamic', endpoint: CODETYPE_ENDPOINTS.GET_ALL }`.
2. **Universal Safety Auto-Inclusion in `getFieldOptions()`**:
   If the control currently holds a value (`currentVal`) that is not present in the options list, automatically prepend `{ label: currentVal, value: currentVal }`:
   ```typescript
   getFieldOptions(fieldName: string): DynamicSelectOption[] {
     const schema = this.currentSchema();
     const field = this.findField(fieldName, schema);
     let options: DynamicSelectOption[] = [];
     if (field?.options?.type === 'static' && !field.dependsOn) {
       options = field.options.data ? [...field.options.data] : [];
     } else {
       options = this.optionsMap().get(fieldName) ?? [];
     }

     // Auto-include active control value if missing from options
     const currentVal = this.form.get(fieldName)?.value;
     if (
       currentVal !== undefined &&
       currentVal !== null &&
       currentVal !== '' &&
       !options.some((opt) => String(opt.value).trim().toLowerCase() === String(currentVal).trim().toLowerCase())
     ) {
       const label =
         typeof currentVal === 'object'
           ? (currentVal.label ?? currentVal.name ?? JSON.stringify(currentVal))
           : String(currentVal);
       return [{ label, value: currentVal }, ...options];
     }

     return options;
   }
   ```
3. **Payload Alias Normalization**: In `patchInitialValues()`, normalize common backend aliases (`codeType`, `codeTypeName`, `codeTypeId`, `generalCodeType`, `type`) so the FormControl receives its value regardless of backend naming variations.

---

### Challenge 11: Missing Translation Keys & Fallback Spillage (Why "buttons.view" Showed as Raw String)
#### ⚠️ The Problem
The header of the form displayed the literal text `buttons.view` instead of a translated string.

#### 🔍 Root Causes
1. **Missing Dictionary Key**: `buttons.view` was not defined in `src/app/core/i18n/default-language.ts`. When `TranslatePipe` cannot find a key in the dictionary, its fallback behavior is to output the literal key name (`buttons.view`).
2. **Title Semantic Mismatch**: In `quick-codes-form.component.ts`, `pageTitle` was defined as `case 'view': return 'buttons.view'`. Because `<app-form-shell>` already displays a mode badge (`[View Only]`), displaying "View" as the title was redundant.

#### ✅ The Solution
1. Add `view: 'View'` to `buttons:` in `default-language.ts` to ensure `buttons.view` always resolves cleanly.
2. In all master forms (`quick-codes`, `clients`, `branches`, `users`), set `pageTitle = computed(() => 'label.<entity>')`. The header now displays:
   **Quick Code** `[View Only]` (or `[Edit Mode]` / `[New Record]`).

---

### Challenge 12: Dual Navigation Collision (Simultaneous `window.history.back()` and `router.navigateByUrl()`)
#### ⚠️ The Problem
Clicking the Back or Cancel button in `<app-form-shell>` triggered erratic routing behavior or cancelled transitions.

#### 🔍 Root Cause
In `FormShellComponent`:
```typescript
onCancel(): void {
  this.cancel.emit();          // Parent component executes this.router.navigateByUrl(this.returnUrl())
  this.handleNavigationBack(); // FormShell simultaneously executes window.history.back()!
}
```
When `[backUrl]` was not passed to `<app-form-shell>`, it called `window.history.back()` while the parent simultaneously navigated to `returnUrl()`.

#### ✅ The Solution
1. Add `readonly backUrl = input<string>()` to `<app-dynamic-form>`.
2. Pass `[backUrl]="returnUrl()"` in all feature form templates:
   ```html
   <app-dynamic-form
     [schemaKey]="schemaKey()"
     [mode]="mode()"
     [initialValue]="initialValue()"
     [title]="pageTitle() | appTranslate"
     [backUrl]="returnUrl()"
     (formCancel)="onCancel()"
   ></app-dynamic-form>
   ```

---

### Challenge 13: Signal Input Reactivity vs Redundant Lifecycle Hooks (`OnInit` / `OnChanges`)
#### ⚠️ The Problem
In components using Angular 22 Signal inputs (`input<T>()`), declaring `implements OnInit, OnChanges` and calling `applySchema()` / `initForm()` in `ngOnInit()` and `ngOnChanges()` causes the form to be destroyed and rebuilt 3 times on mount.

#### ✅ The Solution
In Signal-First components, do **not** duplicate reactivity across `ngOnInit` / `ngOnChanges` and `effect()`. Rely on memoized, guarded `effect()` blocks with `untracked()`. Keep `initForm()` strictly for manual programmatic or unit test invocation.

---

### Challenge 14: Dynamic Master Dropdowns (Eliminating Hardcoded Static Arrays)
#### ⚠️ The Problem
Hardcoding static arrays for master dropdowns (e.g., Code Types, Departments, Document Types) breaks the application when new master records are created in the backend or when database values differ from the hardcoded subset.

#### ✅ The Solution
1. Always configure dropdown options with `type: 'dynamic'`, using endpoint constants from `src/app/apiEndPoint.ts`:
   ```typescript
   options: {
     type: 'dynamic',
     endpoint: CODETYPE_ENDPOINTS.GET_ALL, // 'codeType/search-codeType'
     payload: { page: 1, limit: 100 },
     optionLabel: 'codeType',
     optionValue: 'codeType',
   }
   ```
2. Enhance `DynamicOptionsService` to unwrap nested response structures (`body?.data ?? body?.items ?? body`) and support property fallbacks (`item[labelKey] ?? item.name ?? item.title ?? item.codeType`).

---

### Challenge 15: Double Submissions & Button Loading States
#### ⚠️ The Problem
Users clicking "Save" or "Update" twice rapidly could dispatch simultaneous POST/PUT requests, leading to duplicate database records or 409 Conflict errors.

#### ✅ The Solution
`<app-form-shell>` automatically binds `[loading]="isSubmitting()"` and `[disabled]="isSubmitting()"` on the submit button. Ensure all feature components manage submission state via `createMasterFormState` and never bypass the shell's built-in state bindings.

---

### Challenge 16: Single Font Family & Performance Optimization
#### ⚠️ The Problem
Loading multiple web font families causes layout shifts (CLS) and increases bundle size.

#### ✅ The Solution
Enforce `@fontsource/inter` (weights 400, 500, 600, 700) exclusively in `angular.json`. Heavy export libraries (`xlsx`, `jspdf`, `chart.js`) must always be dynamically imported: `const xlsx = await import('xlsx');`.

---

### Challenge 17: Single-Screen Fixed Layout Architecture (100% Zoom Fit)
#### ⚠️ The Problem
Vertical page scrollbars on the outer browser window cause jitter and misaligned sticky toolbars.

#### ✅ The Solution
Enforce fixed header (`h-14`), fixed sidebar (`w-64`), and fixed footer (`h-8`). The main content area (`main.layout-content`) owns its internal scroll via `overflow-y-auto`, ensuring master tables and dynamic form cards fit cleanly within the viewport at 100% zoom.

---

### Challenge 18: Form Complexity Segregation: Dynamic vs Static Forms (The Table-Inside-Form Mandate)
#### ⚠️ The Problem
In complex business masters like **Company Master**, the Add/Edit form requires an embedded child table (e.g., the **GST Details** table showing Address, Address 2, State Name, GST No, with Add/Edit/Delete row actions and pagination, as highlighted in the architectural audit). Attempting to force child tables, repeating rows, or `FormArray`s into a generic dynamic form engine (`<app-dynamic-form>`) creates severe architectural and runtime failures:
1. **Schema Over-Engineering & Bloat**: Dynamic JSON schemas balloon with nested column definitions, cell editors, row validation states, and complex dropdown dependencies, making metadata unmaintainable.
2. **Reactivity Deadlocks & Main-Thread Freezes**: Patching and synchronizing nested `FormArray` controls with Angular 22 Signals triggers cascading change-detection cycles, leading to 100% CPU lockups and UI deadlocks during Add/Edit/View transitions.
3. **UI/UX Rigidity**: Child tables require dedicated dialogs, custom inline editing, accordions, and domain-specific validation that clash with generic, linear form layouts.

#### ✅ The Solution
1. **Purity of Dynamic Form Engine (`<app-dynamic-form>`)**:
   - Strictly reserved for **simple, lightweight master forms with a small number of standard input fields** (text, number, select, multiselect, date, switch, textarea).
   - Zero child table logic and zero `FormArray` repeating row code are permitted inside `<app-dynamic-form>`.
2. **The Table-Inside-Form Mandate (Dedicated Static Forms)**:
   - **Any form that contains an embedded table/grid inside the Add/Edit screen (e.g. Company Master with GST Details table, Branch Master with address grids, Customer Contract with pricing matrix) MUST NEVER be dynamic.**
   - If previously implemented as dynamic, it MUST be converted into a dedicated, static Angular component (e.g., `CompanyFormComponent`).
3. **Implementation Standards for Static Forms with Tables**:
   - Always wrap the dedicated component inside `<app-form-shell>` and use `<app-form-field>` for top-level inputs (Basic Information, Address, Tax & Registration).
   - Maintain the child table (e.g. GST Details) as a dedicated PrimeNG `<p-table>` or sub-component inside the form template, with strong TypeScript types and dedicated row add/edit/delete handlers.
   - Maintain clean state separation between the parent entity form and child table records.

---

### Challenge 19: Table Setting Architecture & Form Component (TMS Alignment vs Artificial Services)
#### ⚠️ The Problem
In TMS Frontend, table settings (column order, width, visibility, and custom header labels for AG Grid tables) are configured by administrators using a dedicated form component (`TableSettingFormComponent` at `table-setting-form`), saved in the database via `tableSetting/save-tableSetting`, fetched dynamically on grid mount via `tableSetting/get-effective-setting`, and cached locally in `IndexedDbStoreService` under `TABLE_SETTINGS_STORE`.
In CLSRC, an artificial client-side `table-settings.service.ts` with hardcoded registry defaults was previously created, while the actual `TableSettingFormComponent` was completely missing. This prevented administrators from dynamically updating column layouts (e.g., adding `clientId`, `createdAt`, `createdByRole`, `updatedAt`, `updatedBy` to the Quick Code list) and created confusion when searching for corresponding TMS frontend files.

#### ✅ The Solution
1. **Faithful `TableSettingFormComponent` Implementation**:
   - Create `TableSettingFormComponent` at `src/app/pages/masters/table-setting/table-setting-form.component.ts`.
   - Provide a `tableName` input with auto-fetch capability: clicking "Fetch" calls `TABLE_SETTING_ENDPOINTS.GET_EFFECTIVE_SETTING` to populate existing settings JSON from the database.
   - Provide a full JSON textarea with real-time validation indicators (`jsonError()`) and one-click JSON formatting (`formatJson()`).
   - On Save: submit `{ tableName, settings: parsedSettings }` to `TABLE_SETTING_ENDPOINTS.SAVE` via `ApiClientService`.
2. **Immediate IndexedDB Cache Invalidation**:
   - Upon saving in `TableSettingFormComponent`, immediately invalidate the table cache in `IndexedDbStoreService`:
     ```typescript
     void this.indexedDbStore.deleteTableSetting(tableName);
     void this.indexedDbStore.deleteTableSetting(`en::${tableName}`);
     ```
   - This ensures all `<app-master-list>` instances across the application reload updated columns dynamically on next view without requiring manual browser cache clearing.
3. **Route & Navigation Alignment**:
   - Register route `/masters/table-setting-form` and redirect alias `/masterData/global/table-setting-form` in `app.routes.ts`.
   - Add Table Settings to sidebar navigation under the Global Masters menu group.

---

## 3. Architectural Rules & Anti-Pattern Matrix

| Area | Strictly Forbidden (DO NOT) ❌ | Mandatory Pattern (DO) ✅ |
|---|---|---|
| **Form Complexity** | Embedding child tables/grids inside `<app-dynamic-form>` | Forms with child tables (Company Master GST table) ➔ Dedicated static component in `<app-form-shell>`; Small forms with few inputs ➔ `<app-dynamic-form>` |
| **Dynamic Form Engine** | Writing `FormArray` or table column logic in dynamic engine | Keep `<app-dynamic-form>` 100% table-free and lightweight |
| **State Management** | Classic NgRx (Actions, Reducers, Effects, Selectors) | Angular 22 Signals (`signal()`, `computed()`) in root services |
| **Component APIs** | Legacy `@Input()`, `@Output()`, `@ViewChild()` | Signal APIs (`input()`, `output()`, `viewChild()`, `model()`) |
| **API Flow** | Direct `HttpClient` in controllers or components | `Component` ➔ `Feature Service` ➔ `ApiClientService` |
| **Endpoints** | Hardcoded endpoint string literals in files | Import constants from `src/app/apiEndPoint.ts` |
| **Form Screens** | Manual `<div class="card">` and PrimeNG button bars | `<app-form-shell>` and `<app-form-field>` |
| **Form Control Labels**| Hardcoded strings or manual `*ngIf` error blocks | `<app-form-field [control]="..." label="key">` |
| **Side Effects** | Unwrapped signal reads/writes inside `effect()` | Wrap in `untracked(() => { ... })` + instance comparison guards |
| **Master Dropdowns** | Hardcoded static option arrays for master entities | `type: 'dynamic'` with backend search endpoint |
| **Table Columns** | Hardcoded `[columnDefs]` in component templates | Backend table settings via `tableKey` + auto-healing cache |
| **Navigation Back** | Leaving `backUrl` undefined on forms | Explicitly bind `[backUrl]="returnUrl()"` on all form wrappers |
| **Action Verbs** | Using action verbs (`buttons.view`) as screen titles | Localized entity noun (`label.<entity>`) + shell mode badge |
| **Button Styling** | Ad-hoc button classes or arbitrary theme colors | Universal brand orange (`--app-btn-bg: #ea580c`) |
| **Theme Typography** | Dark-on-dark unreadable headers | Explicit white text (`#f8fafc`) on dark header (`#1e293b`) |

---

## 4. Emergency Troubleshooting Decision Tree

```
Form requires an embedded table/grid (like Company Master GST Details)?
├── STOP! Do NOT attempt to build or add table logic to <app-dynamic-form>.
└── Build a dedicated static component wrapped in <app-form-shell> and <app-form-field>.

Page freezes on form navigation (100% CPU)?
├── Check DynamicFormComponent constructor
└── Verify that untracked() wraps all side effects and instance guards are in place.

Dropdown displays placeholder text instead of value?
├── Is options type 'dynamic'? If not, change from static to dynamic.
├── Is getFieldOptions() auto-including missing values? Verify currentVal prepend logic.
└── Are backend property aliases mapped in patchInitialValues()?

Form header displays "buttons.view" or raw key?
├── Check if buttons.view exists in default-language.ts.
└── Verify pageTitle signal outputs entity key (label.<entity>), not button verb.

Cancel or Back navigation behaves erratically?
└── Ensure [backUrl]="returnUrl()" is passed to <app-dynamic-form> and <app-form-shell>.

Grid throws "Grid has already been destroyed"?
└── Guard all gridApi calls with if (this.gridApi && !this.gridApi.isDestroyed()).

Primary table column (Description, Status) missing?
└── Verify auto-heal logic in <app-master-list> purges falsely hidden cached columns.
```

---

## 5. Strict Pre-Flight Verification Checklist

Before marking any task complete or committing code:
- [ ] Forms with embedded tables/grids (Company Master GST Details table, etc.) are built as dedicated static components (NOT dynamic forms).
- [ ] Zero table logic or `FormArray` repeating rows exist inside `<app-dynamic-form>`.
- [ ] Only simple master forms with small numbers of input fields use `<app-dynamic-form>`.
- [ ] `npm run build` compiles with **0 TypeScript and 0 SCSS/lint errors**.
- [ ] `npm test` passes 100% of unit tests with zero regressions.
- [ ] All API routes use constants from `apiEndPoint.ts` (Zero direct `HttpClient` calls in controllers).
- [ ] No classic Redux (NgRx actions/reducers/selectors) used; native Angular Signals only.
- [ ] All side effects in Angular `effect()` blocks are wrapped in `untracked()`.
- [ ] All dropdown options for dynamic masters use `type: 'dynamic'` from backend search APIs.
- [ ] `getFieldOptions()` auto-includes active control values missing from dropdown options.
- [ ] All form screens bind `[backUrl]="returnUrl()"`.
- [ ] All table settings are loaded dynamically via `tableKey`.
- [ ] High contrast typography verified across both Light (`.app-light`) and Dark (`.app-dark`) modes.
- [ ] All user-visible strings registered in `src/app/core/i18n/default-language.ts`.
- [ ] Destruction safety: All `gridApi` references guarded with `!this.gridApi.isDestroyed()`.
- [ ] All primary buttons adhere to universal brand styling (`--app-btn-bg: #ea580c`).
- [ ] Fixed single-screen layout preserved (fixed header, sidebar, footer, no window-level scrollbar).

