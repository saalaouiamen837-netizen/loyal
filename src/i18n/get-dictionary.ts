import type { Locale } from "./config";
import { arDictionary } from "./dictionaries/ar";
import { frDictionary } from "./dictionaries/fr";

export type Dictionary = typeof arDictionary | typeof frDictionary;

export function getDictionary(locale: Locale): Dictionary {
  return locale === "fr" ? frDictionary : arDictionary;
}
