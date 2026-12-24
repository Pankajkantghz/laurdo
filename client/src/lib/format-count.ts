type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

/** Format a count using the locale's plural rules and a translated {count} placeholder. */
export function formatCount(locale: string, count: number, forms: PluralForms, pluralLocale = locale): string {
  const category = new Intl.PluralRules(pluralLocale).select(count);
  return (forms[category] ?? forms.other).replaceAll("{count}", new Intl.NumberFormat(locale).format(count));
}

/** Replace named placeholders without interpreting any user-provided content. */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{([a-zA-Z][a-zA-Z0-9_]*)\}/g, (placeholder, key: string) =>
    Object.hasOwn(values, key) ? String(values[key]) : placeholder);
}

/** Labels for workout counts in the languages with translated main flows. */
export function formatTrainingCount(locale: string, count: number, kind: "exercise" | "set" | "session" | "daysPerWeek"): string {
  const forms: Record<"en" | "hi" | "es", Record<typeof kind, PluralForms>> = {
    en: { exercise: { one: "{count} exercise", other: "{count} exercises" }, set: { one: "{count} set", other: "{count} sets" }, session: { one: "{count} session", other: "{count} sessions" }, daysPerWeek: { one: "{count} day/week", other: "{count} days/week" } },
    hi: { exercise: { other: "{count} एक्सरसाइज़" }, set: { other: "{count} सेट" }, session: { other: "{count} सेशन" }, daysPerWeek: { other: "{count} दिन/सप्ताह" } },
    es: { exercise: { one: "{count} ejercicio", other: "{count} ejercicios" }, set: { one: "{count} serie", other: "{count} series" }, session: { one: "{count} sesión", other: "{count} sesiones" }, daysPerWeek: { one: "{count} día/semana", other: "{count} días/semana" } },
  };
  const language = locale === "hi" || locale === "es" ? locale : "en";
  return formatCount(locale, count, forms[language][kind], language);
}
