import { DEFAULT_LANGUAGE, LANGUAGE_ROOT_KEYS, LanguageDictionary } from './default-language';

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function deepMergeObjects(
  base: Record<string, unknown>,
  override: Record<string, unknown>,
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base };

  for (const key of Object.keys(override)) {
    const baseValue = result[key];
    const overrideValue = override[key];

    if (isRecord(baseValue) && isRecord(overrideValue)) {
      result[key] = deepMergeObjects(baseValue, overrideValue);
      continue;
    }

    if (typeof overrideValue === 'string' && overrideValue.trim().length > 0) {
      // If base value already has a Devanagari Hindi translation, do not let an ASCII English
      // backend override or stale cache downgrade it to English!
      if (
        typeof baseValue === 'string' &&
        /[\u0900-\u097F]/.test(baseValue) &&
        !/[\u0900-\u097F]/.test(overrideValue)
      ) {
        continue;
      }
      result[key] = overrideValue;
    }
  }

  return result;
}

export function sanitizeLanguagePayload(payload: unknown): Partial<LanguageDictionary> {
  if (!isRecord(payload)) {
    return {};
  }

  const sanitized: Partial<LanguageDictionary> = {};

  // 1. Process recognized nested sections (e.g. payload.buttons = { save: '...' })
  for (const rootKey of LANGUAGE_ROOT_KEYS) {
    const section = payload[rootKey];
    if (isRecord(section)) {
      sanitized[rootKey] = { ...(section as Record<string, string>) };
    }
  }

  // 2. Process flat and dot-notated entries from payload (e.g. payload['buttons.save'] or payload['save'])
  for (const [key, val] of Object.entries(payload)) {
    if (typeof val !== 'string' || !val.trim()) continue;

    if (key.includes('.')) {
      const parts = key.split('.');
      const root = parts[0] as keyof LanguageDictionary;
      const subKey = parts.slice(1).join('.');
      if (LANGUAGE_ROOT_KEYS.includes(root)) {
        if (!sanitized[root]) {
          sanitized[root] = {};
        }
        (sanitized[root] as Record<string, string>)[subKey] = val;
      }
    } else if (!LANGUAGE_ROOT_KEYS.includes(key as any)) {
      // Flat key: find matching section in DEFAULT_LANGUAGE
      for (const rootKey of LANGUAGE_ROOT_KEYS) {
        const defaultSection = DEFAULT_LANGUAGE[rootKey];
        if (defaultSection && typeof defaultSection === 'object' && key in defaultSection) {
          if (!sanitized[rootKey]) {
            sanitized[rootKey] = {};
          }
          (sanitized[rootKey] as Record<string, string>)[key] = val;
        }
      }
    }
  }

  return sanitized;
}

/**
 * Deep-merges a remote or localized language payload with a fallback dictionary.
 */
export function deepMergeLanguage(
  fallback: LanguageDictionary,
  payload: unknown,
): LanguageDictionary {
  const safePayload = sanitizeLanguagePayload(payload);
  return deepMergeObjects(
    fallback as unknown as Record<string, unknown>,
    safePayload as Record<string, unknown>,
  ) as unknown as LanguageDictionary;
}

/**
 * Convenience helper to merge an incoming payload directly onto the default English dictionary.
 */
export function mergeWithDefaultLanguage(payload: unknown): LanguageDictionary {
  return deepMergeLanguage(DEFAULT_LANGUAGE, payload);
}
