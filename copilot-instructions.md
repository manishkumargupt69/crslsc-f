# Copilot Instructions - TMS Frontend

This file defines implementation guidelines for AI-assisted development in this repository.
Source of truth: AGENTS.md, existing code patterns, and current project structure.

## Project Context

- Framework: Angular 19 (standalone-first)
- UI: PrimeNG 19 with Ultima/Aura theme
- Tables: AG Grid 34 and shared master-list where applicable
- Forms: Reactive Forms + shared Dynamic Form engine
- Language: TypeScript strict mode
- Path alias: `@/*` -> `src/app/*`

## Required Commands

- Install: `npm install`
- Dev: `npm start`
- Build: `npm run build`
- Test: `npm test`
- Format: `npm run format`

Before finalizing any task:
1. Build must pass.
2. No new TypeScript/template errors.
3. No behavior regressions in touched flows.

## Key Paths To Follow

- Feature pages: `src/app/pages`
- Shared reusable UI/utilities: `src/app/shared`
- Core facades/services/auth/session: `src/app/core`
- Routes: `src/app.routes.ts`
- API endpoint constants: `src/app/apiEndPoint.ts`
- App config/theme/providers: `src/app.config.ts`
- PrimeNG import aggregation: `src/app/importPrimeNg.ts`
- Dynamic form engine: `src/app/shared/dynamic-form/dynamic-form.component.ts`
- Architecture docs: `docs/architecture.md`

## Coding Rules

1. Preserve existing business behavior unless task explicitly asks to change it.
2. Prefer minimal, localized changes over broad refactors.
3. Reuse existing shared helpers/components before creating new ones.
4. Do not add new `any` types unless unavoidable.
5. Keep code consistent with surrounding naming and structure.
6. Do not hardcode backend URLs; use `environment.baseUrls` and `apiEndPoint.ts`.
7. Do not bypass auth/permission/guard flow.
8. Keep all user-facing strings localization-ready (no hardcoded feature text).
9. For any form work (new or updated), all user-facing text must use multilingual keys from the shared translation object. This includes labels, placeholders, validation errors, button text, dialog text, tooltips, group titles, tabs, and info messages.
10. Prefer existing keys first (for example under `label`, `placeholder`, `errorMessages`, `buttons`, `dialogs`, `tooltips`, `group`, `tabs`, `common`, `info`, `auth`, `verification`, `forgotPassword`, `newPassword`). Add new keys only when no suitable key exists.
11. For every new component, all labels, button text, placeholders, tooltips, headings, table text, empty states, validation messages, toast/dialog messages, and other user-visible text must use the multilingual/localization pattern already used in this codebase.

## Multilingual Rules (Copilot and Codex)

- These rules apply to both Copilot and Codex generated changes.
- New components must not introduce hardcoded user-visible text in templates or TypeScript.
- Use the current multilingual implementation based on translation service + app store + IndexedDB persistence; do not reintroduce old pipe-only translation flow for new work.
- Reuse existing translation keys/patterns where available; add new keys when needed.
- For every multilingual key used in UI/validation/messages, ensure an entry exists in the default language file. If missing, add it there first as the baseline fallback.
- Keep labels, messages, and helper text localization-ready from initial implementation (not as a later cleanup).

## Angular Rules

- Follow Angular 19 patterns used in this repo.
- Prefer standalone components for new UI.
- Use `inject()` where it matches local style.
- Use `ChangeDetectionStrategy.OnPush` for new presentational components when practical.
- Prefer `ChangeDetectionStrategy.OnPush` broadly for feature components where compatible with current behavior.
- Prefer Angular Signals for local reactive state/computed values/effects, and use NgRx store patterns for shared/feature-level state flows.
- For performance-sensitive screens, reduce unnecessary change detection and large object bindings by using minimal view models and immutable updates.
- Keep lazy-route, feature-oriented structure.

## Form Rules

- Use Reactive Forms for all new forms.
- Use one source of truth for form state.
- Use `FormArray` for nested collections.
- Mark controls touched on failed submit.
- Keep create/edit/view in one shared form structure with mode toggling where existing pattern uses it.

### Dynamic Form Specific

- Reuse shared dynamic form engine.
- Route config-driven form changes through `MasterFieldConfigService`.
- Make dynamic-form changes backward-compatible.
- If touching shared dynamic form behavior, validate add/edit/view/dependent dropdown/tabular flows.
- Dynamic form field text (label/placeholder/help/error/section title/action text) must be multilingual-key driven only; do not hardcode display strings in configs or components.

## List and CRUD Rules

For list/table CRUD pages, default to shared master list:

- Use `src/app/shared/master-list.component.ts` (`<app-master-list>`) unless task explicitly requires a nonstandard table.
- Keep feature list components focused on:
  - data loading
  - permissions
  - row selection
  - navigation/actions
  - delete confirmation
  - export payload
- Prefer table settings from backend table-setting API via `tableKey`; avoid hardcoded column defs when shared pattern supports it.

## Service and API Rules

- Keep domain APIs in feature services.
- Follow API call flow strictly: controller/component -> feature service -> `ApiClientService`.
- No direct API calls from controllers/components (no direct `ApiClientService` or `HttpClient` usage there).
- Use shared services only for cross-cutting concerns.
- Define/consume endpoints from `apiEndPoint.ts`.
- Import endpoint constants in services only; controllers/components must use service methods.
- Prefer typed request/response interfaces close to feature.
- For API responses, map and populate only required/limited fields from backend payloads; do not bind full raw response objects directly into UI/form state.
- Prefer `ApiClientService` for new service work.
- Avoid direct `HttpClient` calls in components.

## UI/Theme Rules

- PrimeNG is the default input/dialog/table/action layer.
- Use `app-lazy-dropdown` only when option data is fetched from API. Do not use `app-lazy-dropdown` for fixed/hardcoded option lists.
- Keep compatibility with Ultima/Aura theme.
- Do not override theme-owned fonts, table headers, or global visual tokens for feature fixes.
- Avoid global styles for local feature issues.

## Do Not

- Do not create parallel form frameworks.
- Do not bypass shared permission handling.
- Do not hardcode auth/company/branch headers in features.
- Do not introduce untyped API payloads for new work.
- Do not refactor unrelated legacy code in focused tasks.

## Definition of Done

A task is complete only when:

1. Requested behavior is implemented and verified in relevant flows.
2. `npm run build` passes.
3. No new TS/template errors.
4. Permission visibility and read-only behavior remain correct.
5. Localization-readiness is maintained.
6. Shared infrastructure changes (if any) are backward-safe.
7. New component labels/messages are multilingual-ready and do not use hardcoded user-facing text.

## Notes For AI Assistants

- Prefer small, reviewable diffs.
- When adding logic to shared components, document assumptions in code comments only where needed.
- If requirements conflict with existing shared patterns, follow AGENTS.md and existing project architecture.
