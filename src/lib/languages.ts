import { z } from "zod";

/** Languages the AI can write explanations in. UI labels stay in English. */
export const LANGUAGES = {
  en: { name: "English", native: "English" },
  fil: { name: "Filipino", native: "Filipino" },
  es: { name: "Spanish", native: "Español" },
  pt: { name: "Portuguese", native: "Português" },
  fr: { name: "French", native: "Français" },
  id: { name: "Indonesian", native: "Bahasa Indonesia" },
  hi: { name: "Hindi", native: "हिन्दी" },
  ar: { name: "Arabic", native: "العربية" },
  ja: { name: "Japanese", native: "日本語" },
  ko: { name: "Korean", native: "한국어" },
  "zh-Hans": { name: "Simplified Chinese", native: "简体中文" },
} as const;

export type Lang = keyof typeof LANGUAGES;

export const langSchema = z.enum(Object.keys(LANGUAGES) as [Lang, ...Lang[]]);

/** For URL params and storage: anything unknown falls back to English. */
export function toLang(value: unknown): Lang {
  return langSchema.catch("en").parse(value);
}

/** Best match for a browser language tag such as "pt-BR"; English when there is none. */
export function detectLang(tag: string): Lang {
  if (/^zh(-Hans\b|-CN|-SG|$)/i.test(tag)) return "zh-Hans";
  const base = tag.toLowerCase().split("-")[0];
  return toLang(base === "tl" ? "fil" : base);
}

/** Tour page URL; English is the default, so it stays out of the URL. */
export function tourHref(owner: string, repo: string, lang: Lang): string {
  const path = `/tour/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  return lang === "en" ? path : `${path}?lang=${lang}`;
}
