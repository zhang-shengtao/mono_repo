import { createI18n } from "vue-i18n";
import { getStorage, setStorage } from "@/utils/storage";
import en from "./en";
import zhTW from "./zh-TW";

export type AppLocale = "zh-TW" | "en";

const LOCALE_STORAGE_KEY = "admin:locale";
const storedLocale = getStorage<string>(LOCALE_STORAGE_KEY, "zh-TW");
const initialLocale: AppLocale = storedLocale === "en" ? "en" : "zh-TW";

if (typeof document !== "undefined") document.documentElement.lang = initialLocale;

export const i18n = createI18n({
  legacy: false,
  locale: initialLocale,
  fallbackLocale: "zh-TW",
  messages: {
    "zh-TW": zhTW,
    en,
  },
});

export const locale = i18n.global.locale;

export function setLocale(value: AppLocale) {
  locale.value = value;
  setStorage(LOCALE_STORAGE_KEY, value);
  if (typeof document !== "undefined") document.documentElement.lang = value;
}

export function t(source: string, values: Record<string, string | number> = {}): string {
  return i18n.global.t(source, values);
}
