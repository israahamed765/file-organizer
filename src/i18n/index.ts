import { en, type Locale } from "./en";
import { ar } from "./ar";

const dictionaries: Record<Locale, typeof en> = { en, ar };

export function getDictionary(locale: Locale) {
  return dictionaries[locale];
}

export function translate(
  locale: Locale,
  key: string,
  params?: Record<string, string | number>
): string {
  const keys = key.split(".");
  let value: unknown = dictionaries[locale];

  for (const k of keys) {
    if (value === undefined || value === null) break;
    if (Array.isArray(value) && /^\d+$/.test(k)) {
      value = value[parseInt(k, 10)];
    } else if (typeof value === "object" && k in value) {
      value = (value as Record<string, unknown>)[k];
    } else {
      value = undefined;
      break;
    }
  }

  if (typeof value !== "string") {
    // fallback to English
    let fallback: unknown = en;
    for (const k of keys) {
      if (fallback === undefined || fallback === null) break;
      if (Array.isArray(fallback) && /^\d+$/.test(k)) {
        fallback = fallback[parseInt(k, 10)];
      } else if (typeof fallback === "object" && k in fallback) {
        fallback = (fallback as Record<string, unknown>)[k];
      } else {
        return key;
      }
    }
    value = typeof fallback === "string" ? fallback : key;
  }

  let result = value as string;
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      result = result.replace(`{${k}}`, String(v));
    });
  }
  return result;
}

export { en, ar };
export type { Locale };
