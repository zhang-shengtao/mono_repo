import { createI18n } from "vue-i18n";
import { getStorage, setStorage } from "@/utils/storage";
import en from "./en";
import zhCN from "./zh-CN";
import zhTW from "./zh-TW";

export const languages = {
  "zh-CN": { label: "简体中文", short: "简" },
  "zh-TW": { label: "繁體中文", short: "繁" },
  en: { label: "English", short: "EN" },
} as const;

export type AppLocale = keyof typeof languages;

const LOCALE_STORAGE_KEY = "admin:locale";
const storedLocale = getStorage<string>(LOCALE_STORAGE_KEY, "zh-CN");
const initialLocale: AppLocale = storedLocale === "en" || storedLocale === "zh-TW" ? storedLocale : "zh-CN";

if (typeof document !== "undefined") document.documentElement.lang = initialLocale;

export const i18n = createI18n({
  legacy: false,
  locale: initialLocale,
  fallbackLocale: "zh-CN",
  messages: {
    "zh-CN": zhCN,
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
