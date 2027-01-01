import { useApi } from "../../lib/api-context";
import { Languages } from "lucide-react";
import { isLocale, languages, useLanguage } from "../../lib/language";

export function LanguageSelector({ compact = false, iconOnly = false }: { compact?: boolean; iconOnly?: boolean }) {
  const { locale, setLocale, t } = useLanguage();
  const { saveLanguage } = useApi();
  if (iconOnly) return <label className="relative grid size-10 shrink-0 place-items-center text-muted hover:bg-soft">
    <Languages size={19} aria-hidden="true" />
    <select aria-label={t("Language")} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" value={locale}
      onChange={event => { if (isLocale(event.target.value)) { setLocale(event.target.value); saveLanguage(event.target.value); } }}>
      {languages.map(language => <option key={language.code} value={language.code}>{language.name}</option>)}
    </select>
  </label>;
  if (compact) return <label className="relative inline-flex min-h-10 items-center text-xs text-ink">
    <span className="pointer-events-none">{languages.find(language => language.code === locale)?.name ?? "English"} ▾</span>
    <select aria-label={t("Language")} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" value={locale} onChange={event => { if (isLocale(event.target.value)) { setLocale(event.target.value); saveLanguage(event.target.value); } }}>
      {languages.map(language => <option key={language.code} value={language.code}>{language.name}</option>)}
    </select>
  </label>;
  return <label className="inline-flex min-h-10 items-center gap-1 rounded-lg px-1 text-muted hover:bg-soft">
    <Languages size={17} aria-hidden="true" />
    <span className="sr-only">{t("Language")}</span>
    <select aria-label={t("Language")} className="min-h-10 w-20 max-[480px]:w-14 max-[359px]:w-10 sm:w-28 cursor-pointer bg-transparent text-xs text-ink outline-none focus-visible:outline-2 focus-visible:outline-accent" value={locale} onChange={event => { if (isLocale(event.target.value)) { setLocale(event.target.value); saveLanguage(event.target.value); } }}>
      {languages.map(language => <option key={language.code} value={language.code}>{language.name}{!["en", "hi"].includes(language.code) ? ` · ${t("Preview")}` : ""}</option>)}
    </select>
  </label>;
}
