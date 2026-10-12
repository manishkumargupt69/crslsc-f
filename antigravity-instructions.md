# Antigravity Instructions - TMS Frontend

This file contains optimized instructions and guidelines for the Antigravity agentic AI assistant.

---

## 🚀 Environment & Commands

- **Node Version**: 20+
- **Setup**: `npm install` (run before other commands)
- **Dev Server**: `npm start`
- **Production Build**: `npm run build`
- **Testing**: `npm test`
- **Formatting**: `npm run format`

> [!IMPORTANT]
> **Definition of Done**: A task is only complete when `npm run build` passes with **no new TypeScript/template errors**, and no behavioral regressions are introduced.

---

## 📂 Key Project Paths

- **Feature Pages**: `src/app/pages`
- **Shared/Reusable Components & Utilities**: `src/app/shared`
- **Core Facades / API Services / Auth / Session**: `src/app/core`
- **Routing Configuration**: `src/app.routes.ts`
- **App Config & Theme Providers**: `src/app.config.ts`
- **PrimeNG Import Aggregation**: `src/app/importPrimeNg.ts`
- **API Endpoint Constants**: `src/app/apiEndPoint.ts`
- **Dynamic Form Engine**: `src/app/shared/dynamic-form/dynamic-form.component.ts`
- **Docs**: `docs/`

---

## 🛠️ Core Coding Rules

1. **Preserve Business Logic**: Always preserve existing business behavior unless explicitly asked to modify it.
2. **Minimal Changes**: Prefer small, localized edits over broad refactorings.
3. **No Any**: Avoid introducing new `any` types unless absolutely unavoidable.
4. **Style Consistency**: Match the naming, structure, and style of surrounding code.
5. **No Hardcoded URLs**: Always use `environment.baseUrls` and endpoint constants from `src/app/apiEndPoint.ts`.
6. **No Bypass**: Never bypass authentication, permissions, or routing guard flows.
7. **Clean Headers**: Do not hardcode authorization, company, or branch headers in feature pages/services — let interceptors handle them.

---

## 🌐 Multilingual & Localization Rules

- **No Hardcoded User-Visible Strings**: All visible text in templates or TypeScript (labels, placeholders, tooltips, headings, table text, empty states, validation messages, toast/dialog messages, buttons) must use multilingual translation keys.
- **Translation Engine**: Use the translation service with store + IndexedDB persistence. **Do not** reintroduce the legacy pipe-only translation flow.
- **Baseline Fallback**: Every multilingual key used must exist in the default language file. Add missing keys there first before referencing them in the UI.
- **Key Reuse**: Reuse existing keys under common namespaces (e.g., `label`, `placeholder`, `errorMessages`, `buttons`, `dialogs`, `tooltips`, `group`, `tabs`, `common`, `info`, `auth`) before creating new ones.

---

## 🅰️ Angular & Signals Rules

- **Angular 19 Standalone**: Prefer standalone components for all new UI.
- **Dependency Injection**: Use `inject()` for DI to match the codebase style.
- **Change Detection**: Use `ChangeDetectionStrategy.OnPush` for new presentational/feature components.
- **Reactivity**:
  - Prefer **Angular Signals** for local reactive state, computed values, and effects.
  - Use **NgRx store** patterns for shared/feature-level state.
- **Performance**: Map API payloads to minimal view models and use immutable updates to avoid unnecessary change detection cycles.

---

## 📝 Form Rules

- **Reactive Forms**: All new forms must be built using Angular Reactive Forms.
- **Nested Collections**: Use `FormArray` for nested collections. Do not perform loose array mutation.
- **Validation**:
  - Mark all form controls as touched on failed submit to trigger validation messages.
  - UI and validation text must be entirely localization-key based.
- **Form Layout**: Prefer one shared form structure with mode toggling (create/edit/view) for standard flows.
- **Sticky Actions**: Provide sticky action bars on long forms.

### Dynamic Form Engine
- Reuse `src/app/shared/dynamic-form/dynamic-form.component.ts`.
- Feed configurations exclusively through `MasterFieldConfigService`. **Do not** hardcode schemas in components.
- Keep dynamic form modifications backward-compatible. Test all modes (add, edit, view-only, dependent dropdowns, tabular).

---

## 📊 Lists, CRUD, & Tables

- **Master List Default**: Use `<app-master-list>` (`src/app/shared/master-list.component.ts`) for all standard lists/tables.
- **Table Columns & Settings**: Columns must be resolved dynamically via the backend table-setting API using a stable `tableKey` (e.g. `QUICK-CODE`, `QUESTIONARY-CONFIG`). **Do not** hardcode `columnDefs` unless a nonstandard grid is explicitly requested.
- **Feature Component Scope**: Keep feature list components thin, owning only:
  - Data loading & export payloads
  - Selection, permissions, & toolbar actions
  - Navigation & delete confirmation
- **CRUD Flow**: Standardize CRUD navigation by emitting toolbar actions, navigating to a shared add/edit/view page, and passing `initialValue`, `returnUrl`, and `viewOnly` using navigation `info` (with `FormAccessGuard`).

---

## 🔌 API & Services

- **API Flow**: Component/Controller ➡️ Feature Service ➡️ `ApiClientService`.
- **No Direct Calls**: Components must never invoke `ApiClientService` or `HttpClient` directly.
- **Typed Payloads**: Define request/response interfaces close to the feature. Map only needed fields from backend payloads; do not bind raw response objects directly to UI/form states.
- **Endpoints**: Declare endpoints in `src/app/apiEndPoint.ts` and import them strictly within services.

---

## 🎨 UI & PrimeNG / AG Grid

- **PrimeNG Components**: Default to PrimeNG for all inputs, selectors, dialogs, toasts, and date pickers.
- **Dropdowns**: Use `app-lazy-dropdown` only for API-driven lists. Use standard components for hardcoded/fixed lists.
- **AG Grid**: Use for complex, data-dense grids requiring advanced filtering, column pinning, sorting, and pagination. Use `ColDef` and `GridOptions`. Keep cell renderers clean and logic-free.
- **Styling & Theme**: Keep styles compatible with the Ultima / Aura theme.
  - ❌ **Do not** manually override theme-owned colors, backgrounds, or fonts.
  - ❌ **Do not** write global styles to solve local component layout issues.

---

## 🚫 Critical Do-Nots

* **Do not** create parallel form or dynamic-form frameworks.
* **Do not** bypass shared permissions or auth guards.
* **Do not** hardcode backend URLs or API headers.
* **Do not** introduce untyped API payloads.
* **Do not** refactor unrelated legacy files during a task.
* **Do not** override global visual styling tokens or fonts.

---

## 📝 Pull Request & Git Guidelines

- **Commit Message Format**: `[area]: short description` (e.g. `[booking]: fix cargo weight validation`).
- **PR Description**: Detail what changed, the affected feature area, any database/API changes, and manual test steps.
