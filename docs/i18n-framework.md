# Angular 22 i18n Multilingual Framework (Signals + IndexedDB)

This document defines the standardized multi-language implementation logic for CLSRC frontend, mirroring the proven architecture of `tms-frontend` under `src/app/core/i18n`.

---

## 1. Architecture Overview & Core Principles

The multilingual framework is designed for:
1. **Zero Runtime Delay & 0 Network Calls on Render**: Dictionaries and role menus are cached in IndexedDB.
2. **Signal-First Reactivity**: Language code and active merged dictionary reside in Angular Signals. Language switches update UI instantly without full page reloads.
3. **Safe Merging with English Fallback**: Translations are merged over `DEFAULT_LANGUAGE`. Any missing translation key automatically retains its English baseline text.
4. **Role-Aware Sidebar Menu Caching**: Menu translations vary by role and are strictly cached with composite keys (`menu_${roleId}_${langCode}`).
5. **Cross-Tab Synchronization**: Language updates broadcast across open browser tabs.

---

## 2. Core Building Blocks (`src/app/core/i18n/`)

| File | Purpose |
| :--- | :--- |
| `default-language.ts` | Defines the strongly typed English fallback dictionary (`DEFAULT_LANGUAGE`), nested root sections, and default language code (`'en'`). |
| `deep-merge-language.util.ts` | Safely validates and merges backend translation payloads over `DEFAULT_LANGUAGE`. Sanitizes recognized root keys and normalizes flat or dot-notated server keys. |
| `indexeddb-store.service.ts` | Manages offline IndexedDB storage across `languages`, `language_menus`, and `meta` stores. |
| `translation.service.ts` | Central service resolving dot-separated keys (e.g. `buttons.save`), token interpolation (`{count}`, `{name}`), active dictionary signal, and language switching lifecycle. |
| `translate.directive.ts` | Reactive directive `[appTranslate]` updating text in-place on signal change. |
| `placeholder.directive.ts` | Companion directive `[appPlaceholder]` (or `[appTranslatePlaceholder]`) updating input placeholder attributes. |
| `tooltip.directive.ts` | Companion directive `[appTooltipTranslate]` (or `[appTranslateTooltip]`) translating PrimeNG tooltip text. |
| `title.directive.ts` | Companion directive `[appTitleTranslate]` (or `[appTranslateTitle]`) translating HTML title attributes. |
| `notification.service.ts` | Wraps PrimeNG `MessageService` to automatically translate toast summaries and detail messages. |

---

## 3. Runtime Lifecycle & Flow

### A. App Startup & Pre-Bootstrap Hydration
1. `provideAppInitializer` in `src/app.config.ts` executes `TranslationService.initLanguage()` before Angular mounts the root component.
2. Active language code is read from IndexedDB `meta` store (falling back to `'en'`).
3. Cached dictionary is loaded from IndexedDB `languages` store and deep-merged over `DEFAULT_LANGUAGE`.
4. `TranslationService.dictionary` signal is initialized, ensuring 0 flickering of raw keys during page render.

### B. Login Flow Hydration
1. On successful login, backend returns user metadata including `defaultLanguage`, `languageData` (available languages), and optional `uiLabels`.
2. Language dictionary is merged and stored in IndexedDB.
3. Role-scoped menu is cached (`menu_${roleId}_${langCode}`).
4. Signal state updates immediately without requiring a browser reload.

### C. Topbar Language Switch
1. User selects a language from the Topbar language dropdown (populated from `languageData`).
2. Language code is normalized (e.g. lowercase `hi`, `en`).
3. Cached dictionary and role menu are applied immediately for instantaneous UX response.
4. Topbar calls the backend language switch API (`auth/change-language` with `{ langCode }`).
5. Server response `uiLabels` is sanitized and deep-merged over `DEFAULT_LANGUAGE`, then persisted to IndexedDB.
6. Server response translated menu is cached under `menu_${roleId}_${langCode}` and applied to `MenuService`.
7. `TranslationService` broadcasts the language change across browser tabs.

### D. Browser Refresh & Persistence
1. App initializer rehydrates the persisted language code from IndexedDB.
2. Sidebar component rehydrates the role-scoped menu from IndexedDB.
3. If menu cache is missing, it falls back to API and restores the cache.

---

## 4. IndexedDB Data Contract

### Object Stores
- `languages`: Language dictionaries keyed by language code (`en`, `hi`, etc.).
- `language_menus`: Menu arrays keyed by plain language code (`en`) and role-scoped key (`menu_${roleId}_${langCode}`).
- `meta`: Metadata store holding active language code (`activeLanguageKey`) and versioning info.

### Role Scoping Strategy
Sidebar menus differ significantly across administrative and operational roles. Menu caching must always include the active role ID:
```ts
const menuCacheKey = `menu_${roleId}_${langCode}`;
```
This guarantees an admin's Hindi menu is never mistakenly displayed to an operational clerk or driver role.

---

## 5. Safe Merging Logic (`deep-merge-language.util.ts`)

The backend API may return translation data in diverse formats:
1. **Nested Section Objects**: `{ buttons: { save: "सहेजें" } }`
2. **Dot-Notated Flat Keys**: `{ "buttons.save": "सहेजें" }`
3. **Un-prefixed Flat Keys**: `{ "save": "सहेजें" }`

`sanitizeLanguagePayload` normalizes all incoming shapes into recognized dictionary sections:
- `buttons`, `label`, `placeholder`, `errorMessages`, `dialogs`, `tooltips`, `navbar`, `common`, `auth`, `info`, `tabs`, `group`.

`deepMergeLanguage` strictly preserves translated non-empty values and ensures that un-translated keys retain English defaults from `default-language.ts`.

---

## 6. Component & Template Implementation Rules

### A. Strict Prohibition: Zero Hardcoded Strings
- No user-visible strings (labels, button text, column headers, dialog text, tooltips, validation messages, empty states) may be hardcoded in HTML or TypeScript.
- Every key used must exist in `default-language.ts` as a baseline fallback before being referenced in components.

### B. Template Usage Examples

```html
<!-- Text translation -->
<h2 [appTranslate]="'tabs.details'"></h2>

<!-- Input placeholder -->
<input pInputText [appPlaceholder]="'placeholder.enterName'" />

<!-- Buttons with tooltip -->
<button pButton [appTranslate]="'buttons.save'" [appTooltipTranslate]="'tooltips.refresh'"></button>

<!-- Title attribute -->
<span [appTitleTranslate]="'dialogs.confirmDelete'" [appTranslate]="'common.info'"></span>
```

### C. TypeScript Usage Examples

```typescript
import { inject } from '@angular/core';
import { TranslationService } from '@/core/i18n/translation.service';
import { NotificationService } from '@/core/i18n/notification.service';

export class FeatureComponent {
  private t = inject(TranslationService);
  private notify = inject(NotificationService);

  // Dynamic translated lookup
  saveLabel = this.t.button('save');
  customerName = this.t.label('customerName');

  // Interpolation support
  welcomeMessage = this.t.translate('common.welcome', undefined, { name: 'User' });

  // Notifications via NotificationService
  onSuccess(): void {
    this.notify.success('common.recordCreatedSuccessfully');
  }
}
```

### D. Master List Headers & Statuses
- `<app-master-list>` reacts automatically to `translationService.dictionary()` signal changes.
- Column headers dynamically resolve translation keys via `getTranslatedHeader(field, rawHeader)`.
- Status badges automatically render translated labels (e.g. "Active"/"Inactive" -> "सक्रिय"/"निष्क्रिय").

---

## 7. Verification Checklist for New Features

- [ ] All UI labels, placeholders, and buttons reference valid translation keys.
- [ ] New translation keys are defined in `src/app/core/i18n/default-language.ts`.
- [ ] No hardcoded strings in templates or TypeScript files.
- [ ] Toasts and notification messages use `NotificationService` with translation keys.
- [ ] Page functions seamlessly in offline/cached mode using IndexedDB.
- [ ] Language changes instantly update active page UI without requiring a full page refresh.
