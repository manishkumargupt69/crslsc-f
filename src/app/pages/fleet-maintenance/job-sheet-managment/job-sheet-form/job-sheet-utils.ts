export function formatToISODate(dateInput: any): string | null {
  if (!dateInput) return null;

  const d = new Date(dateInput);

  if (isNaN(d.getTime())) {
    return String(dateInput);
  }

  return d.toISOString();
}

export function buildUpdatePayload(
  original: any,
  current: any,
  options?: {
    ignoredKeys?: string[];
  }
) {
  const ignoredKeysSet = options?.ignoredKeys && options.ignoredKeys.length > 0
    ? new Set(options.ignoredKeys)
    : null;

  const files = {
    added: [] as any[],
    removed: [] as any[],
    updated: [] as any[]
  };

  const getFileKey = (file: File) =>
    `${file.name}_${file.size}_${file.lastModified}`;

  const isFile = (value: any): value is File =>
    typeof File !== "undefined" && value instanceof File;

  const isDateLike = (value: any): boolean => {
    if (value instanceof Date) return true;

    if (typeof value !== "string") return false;

    const parsed = Date.parse(value);
    return !isNaN(parsed);
  };

  const areDatesEqual = (a: any, b: any): boolean => {
    if (!isDateLike(a) || !isDateLike(b)) {
      return false;
    }

    return (
      new Date(a).getTime() ===
      new Date(b).getTime()
    );
  };

  function walk(oldVal: any, newVal: any, path = ""): any {
    // ---------------- FILE ----------------

    if (isFile(oldVal) || isFile(newVal)) {
      // Added
      if (!isFile(oldVal) && isFile(newVal)) {
        files.added.push({
          path,
          file: newVal
        });
        return undefined;
      }

      // Removed
      if (isFile(oldVal) && !isFile(newVal)) {
        files.removed.push({
          path,
          file: oldVal
        });
        return undefined;
      }

      // Same file
      if (
        isFile(oldVal) &&
        isFile(newVal) &&
        getFileKey(oldVal) === getFileKey(newVal)
      ) {
        return undefined;
      }

      // Replaced file
      files.updated.push({
        path,
        oldFile: oldVal,
        newFile: newVal
      });

      return undefined;
    }

    // ---------------- ARRAY ----------------

    if (Array.isArray(oldVal) || Array.isArray(newVal)) {
      const oldArr = Array.isArray(oldVal) ? oldVal : [];
      const newArr = Array.isArray(newVal) ? newVal : [];

      // Special handling for arrays of files
      const oldFiles = oldArr.filter(isFile);
      const newFiles = newArr.filter(isFile);

      if (oldFiles.length || newFiles.length) {
        const oldMap = new Map(
          oldFiles.map(file => [getFileKey(file), file])
        );

        const newMap = new Map(
          newFiles.map(file => [getFileKey(file), file])
        );

        for (const [key, file] of newMap) {
          if (!oldMap.has(key)) {
            files.added.push({
              path,
              file
            });
          }
        }

        for (const [key, file] of oldMap) {
          if (!newMap.has(key)) {
            files.removed.push({
              path,
              file
            });
          }
        }

        const filesChanged =
          files.added.some(f => f.path === path) ||
          files.removed.some(f => f.path === path);

        return filesChanged ? newArr : undefined;
      }

      let changed = oldArr.length !== newArr.length;

      const max = Math.max(
        oldArr.length,
        newArr.length
      );

      for (let i = 0; i < max && !changed; i++) {
        const diff = walk(
          oldArr[i],
          newArr[i],
          `${path}[${i}]`
        );

        if (diff !== undefined) {
          changed = true;
        }
      }

      return changed ? newArr : undefined;
    }

    // ---------------- DATES (Date instances) ----------------

    if (oldVal instanceof Date || newVal instanceof Date) {
      if (areDatesEqual(oldVal, newVal)) {
        return undefined;
      }
      return newVal;
    }

    // ---------------- OBJECT ----------------

    const oldIsObject =
      oldVal &&
      typeof oldVal === "object";

    const newIsObject =
      newVal &&
      typeof newVal === "object";

    if (oldIsObject || newIsObject) {
      const result: any = {};
      let changed = false;

      const keys = new Set([
        ...Object.keys(oldVal || {}),
        ...Object.keys(newVal || {})
      ]);

      for (const key of keys) {
        if (ignoredKeysSet && ignoredKeysSet.has(key)) {
          continue;
        }

        const diff = walk(
          oldVal?.[key],
          newVal?.[key],
          path ? `${path}.${key}` : key
        );

        if (diff !== undefined) {
          result[key] = diff;
          changed = true;
        }
      }

      return changed ? result : undefined;
    }

    // ---------------- DATES (strings) ----------------

    if (areDatesEqual(oldVal, newVal)) {
      return undefined;
    }

    // ---------------- PRIMITIVES ----------------

    const isNormalizedEqual = (a: any, b: any) => {
      if (a === b) return true;
      const isEmptyA = a === null || a === undefined || a === '';
      const isEmptyB = b === null || b === undefined || b === '';
      return isEmptyA && isEmptyB;
    };

    if (!isNormalizedEqual(oldVal, newVal)) {
      return newVal;
    }

    return undefined;
  }

  const changedFields =
    walk(original, current) || {};

  // console.log("build update called", changedFields);
  return {
    changedFields,
    files,
    hasChanges:
      Object.keys(changedFields).length > 0 ||
      files.added.length > 0 ||
      files.removed.length > 0 ||
      files.updated.length > 0
  };
}