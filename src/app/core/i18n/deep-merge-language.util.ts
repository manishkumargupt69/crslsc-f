import { DEFAULT_LANGUAGE, LANGUAGE_ROOT_KEYS, LanguageDictionary } from './default-language';

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function deepMergeObjects(
  base: Record<string, unknown>,
  override: Record<string, unknown>
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base };

  for (const key of Object.keys(override)) {
    const baseValue = result[key];
    const overrideValue = override[key];

    if (isRecord(baseValue) && isRecord(overrideValue)) {
      result[key] = deepMergeObjects(baseValue, overrideValue);
      continue;
    }

    if (typeof overrideValue === 'string') {
      result[key] = overrideValue;
    }
  }

  return result;
}

export function isValidLanguagePayload(payload: unknown): payload is Partial<LanguageDictionary> {
  if (!isRecord(payload)) {
    return false;
  }

  return LANGUAGE_ROOT_KEYS.every((rootKey) => {
    const section = payload[rootKey];
    return section == null || isRecord(section);
  });
}

export function sanitizeLanguagePayload(payload: unknown): Partial<LanguageDictionary> {
  if (!isRecord(payload)) {
    return {};
  }

  const sanitized: Partial<LanguageDictionary> = {};

  for (const rootKey of LANGUAGE_ROOT_KEYS) {
    const section = payload[rootKey];
    if (isRecord(section)) {
      sanitized[rootKey] = section as Record<string, string>;
    }
  }

  return sanitized;
}

export function deepMergeLanguage(
  fallback: LanguageDictionary,
  payload: unknown
): LanguageDictionary {
  const safePayload = sanitizeLanguagePayload(payload);
  return deepMergeObjects(
    fallback as unknown as Record<string, unknown>,
    safePayload as Record<string, unknown>
  ) as unknown as LanguageDictionary;
}

export function mergeWithDefaultLanguage(payload: unknown): LanguageDictionary {
  return deepMergeLanguage(DEFAULT_LANGUAGE, payload);
}
