# Angular 19 i18n Framework (Signals + IndexedDB)

This project uses a centralized multilingual framework under `src/app/core/i18n`.
It supports:

- Signal-based reactive translations.
- IndexedDB cache for dictionaries and sidebar menus.
- Backend sync on language change.
- Role-aware menu caching for correct sidebar language.

## Core Building Blocks

- `src/app/core/i18n/default-language.ts`
- `src/app/core/i18n/deep-merge-language.util.ts`
- `src/app/core/i18n/indexeddb-store.service.ts`
- `src/app/core/i18n/app-state.store.ts`
- `src/app/core/i18n/translation.service.ts`
- `src/app/core/i18n/translate.directive.ts`
- `src/app/core/i18n/placeholder.directive.ts`
- `src/app/core/i18n/tooltip.directive.ts`
- `src/app/core/i18n/title.directive.ts`
- `src/app/core/i18n/notification.service.ts`

## Current Runtime Flow (Updated)

### 1) App startup

1. `TranslationService.initializeLanguage()` runs from app initializer (`src/app.config.ts`).
2. Active language code is read from IndexedDB meta store.
3. Language dictionary is loaded from IndexedDB and merged with `DEFAULT_LANGUAGE`.
4. `AppStateStore` signal is updated before rendering.

### 2) Login success

1. Login response may include `uiLabels` and default role menu.
2. Language dictionary is merged and saved with `applyBackendLanguage(...)`.
3. Role menu is saved with `saveLanguageMenu(languageCode, menu, roleId)`.
4. UI updates from signal state without page refresh.

### 3) Language switch from topbar (new behavior)

1. Selected language is normalized (lowercase code).
2. Cached dictionary/menu is applied immediately (fast UX).
3. Language API is called on every language switch to keep server and cache synchronized.
4. API `uiLabels` are persisted via `applyBackendLanguage(...)`.
5. API menu is persisted via `saveLanguageMenu(languageCode, menu, roleId)`.
6. Sidebar role object is updated in memory so menu labels change without full reload.

### 4) Browser refresh behavior (new behavior)

1. On topbar init, active language is rehydrated.
2. Role-scoped menu is fetched from IndexedDB and applied.
3. If menu cache is missing, API is used as fallback and cache is repaired.
4. Result: topbar selected language and sidebar language remain consistent after refresh.

## IndexedDB Data Contract

### Stores

- `languages`: language dictionaries by language code.
- `language_menus`: menu arrays by code and code+role key.
- `meta`: active language metadata.

### Menu key strategy

- Plain key: `en`
- Role-scoped key: `en::roleId`

Role-scoped cache is preferred to avoid cross-role sidebar text mismatch.

## Implementation Guide by Area

### A) App bootstrap

- Keep `provideAppInitializer(() => inject(TranslationService).initializeLanguage())` in `src/app.config.ts`.
- Do not bypass this initializer in feature modules.

### B) Auth/Login integration

In login save flow (`src/app/pages/auth/auth.service.ts`):

1. Resolve language code from `loginInfo.userData.defaultLanguage`.
2. Save role menu if provided.
3. Save `uiLabels` using `applyBackendLanguage(...)`.
4. If no `uiLabels`, call `switchLanguage(languageCode)` to align active state.

### C) Topbar language switch integration

In `src/app/layout/components/app.topbar.ts`:

1. Always normalize incoming language code.
2. Apply cached language/menu first for responsiveness.
3. Always call language API on switch.
4. Persist API dictionary and menu in IndexedDB.
5. Apply translated menu to active role object.
6. Never trigger window reload for language switch.

### D) Sidebar/menu consistency

- Sidebar reads from active role object (`roleComponent`).
- After receiving translated menu, update role object via role management service.
- On refresh, hydrate and re-apply cached menu for active language and role.

### E) Dynamic form and shared components

For `src/app/shared/dynamic-form/dynamic-form.component.html` and similar reusable templates:

- Use translated helpers (`translateKey`, `translateFieldLabel`, `translateFieldPlaceholder`, etc.) for all labels/placeholders/messages.
- Keep validation messages translation-key driven.
- Avoid hardcoded user-visible text in templates and TypeScript.
- Continue using existing form directives and dynamic config fields (for example, field `label`, `placeholder`, and input transform settings) while resolving visible copy through translation service.

### F) Notifications and dialogs

- Use `NotificationService` or `TranslationService.translate(...)` with fallback for toast/dialog text.
- Keep confirmation, error, and success content key-based.

## TypeScript Usage Example

```ts
import { inject } from '@angular/core';
import { TranslationService } from '@/core/i18n/translation.service';
import { NotificationService } from '@/core/i18n/notification.service';

export class ExampleComponent {
  private t = inject(TranslationService);
  private notify = inject(NotificationService);

  saveButton = this.t.button('save');
  customerName = this.t.label('customerName');

  loadingMessage = this.t.translate(
    'dialogs.loadingTab',
    undefined,
    { tabName: 'Customer' }
  );

  onSuccess(): void {
    this.notify.success('common.userCreatedSuccessfully');
  }
}
```

## Template Usage Example

```html
<h2 [appTranslate]="'tabs.details'"></h2>

<input
  pInputText
  [appPlaceholder]="'placeholder.enterName'"
/>

<button
  pButton
  [appTranslate]="'buttons.save'"
  [appTooltipTranslate]="'tooltips.refresh'"
></button>

<span
  [appTitleTranslate]="'dialogs.confirmDelete'"
  [appTranslate]="'common.info'"
></span>
```

## Rules to Follow for New Screens

1. Add keys in `DEFAULT_LANGUAGE` first.
2. Keep backend payload shape aligned with required root sections.
3. Merge backend payload with `DEFAULT_LANGUAGE` before store update.
4. Use `TranslationService` and translation directives; avoid direct dictionary access.
5. Keep menu and dictionary cache updates in IndexedDB when language changes.
6. Do not reload page for language changes.

## Troubleshooting Checklist

### Language is correct in topbar but wrong in sidebar after refresh

- Verify topbar load hydration executes and applies cached role-scoped menu.
- Verify menu key includes role scoping (`language::roleId`).
- Verify active role object receives updated `roleComponent`.

### Language switch updates labels but not menu

- Check API response contains translated menu section.
- Ensure `saveLanguageMenu(...)` is called for current role.
- Ensure `applyLanguageMenu(...)` is called after API/cache fetch.

### Missing text shows raw key

- Confirm key exists in `default-language.ts`.
- Confirm backend payload section type is object (not array).
- Confirm key path is correct and nested path uses dot notation.
