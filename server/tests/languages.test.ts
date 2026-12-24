import { describe, expect, it } from "vitest";
import { languages, isLocale } from "../../client/src/lib/language";
import { translations } from "../../client/src/lib/translations";
import { formatCount, formatMessage, formatTrainingCount } from "../../client/src/lib/format-count";
import { hindiMain } from "../../client/src/lib/hindi-main";
import { spanishMain } from "../../client/src/lib/spanish-main";
import { spanishCore } from "../../client/src/lib/spanish-core";
import { mainCopy } from "../../client/src/lib/main-copy";
import { storyData } from "../../client/src/components/common/activity-story";

describe("language support", () => {
  it("contains all requested languages and rejects unknown locales", () => {
    expect(languages.map(language => language.code)).toEqual(["en", "ja", "de", "fr", "es", "pt-BR", "ko", "zh-CN", "hi", "ar", "id", "ru"]);
    expect(isLocale("pt-BR")).toBe(true);
    expect(isLocale("unknown")).toBe(false);
  });

  it("provides nonempty translations for the shared navigation and actions", () => {
    for (const { code } of languages.filter(language => !["en", "hi"].includes(language.code))) {
      for (const key of ["Home", "Training", "Language", "Share image", "Cancel", "Exercises", "Sets"]) {
        expect(translations[code]?.[key], `${code}: ${key}`).toBeTruthy();
      }
    }
  });

  it("covers the same main-flow interface labels in Spanish as Hindi", () => {
    const missing = Object.keys(hindiMain).filter(key => !spanishMain[key]);
    expect(missing).toEqual([]);
    expect(translations.es["Sign in"]).toBe("Iniciar sesión");
    expect(translations.es["Find my plan"]).toBe("Buscar mi plan");
    expect(translations.es["Strength progress"]).toBe("Progreso de fuerza");
  });

  it("preserves named placeholders in both primary translations", () => {
    const placeholders = (value: string) => [...value.matchAll(/\{[a-zA-Z][a-zA-Z0-9_]*\}/g)].map(match => match[0]).sort();
    for (const locale of [mainCopy.hi, mainCopy.es]) {
      for (const [key, value] of Object.entries(locale)) expect(placeholders(value), key).toEqual(placeholders(key));
    }
    expect(formatMessage("Set {number} · {unknown}", { number: 2 })).toBe("Set 2 · {unknown}");
  });

  it("localizes shared summaries while preserving a user-authored title", () => {
    const activity = { kind: "workout", title: "Back", date: "2026-12-23T09:00:00Z", exercises: [{ sets: 1, reps: 10, weight: 5 }] };
    const result = storyData(activity, "es", value => spanishCore[value] ?? value);
    expect(result.title).toBe("Back");
    expect(result.stats.find(stat => stat.label === "Series")?.value).toBe("1");
  });

  it("formats counts using locale plural rules and preserves the count placeholder", () => {
    const english = { one: "{count} set", other: "{count} sets" };
    expect(formatCount("en", 1, english)).toBe("1 set");
    expect(formatCount("en", 2, english)).toBe("2 sets");
    expect(formatCount("hi", 2, { other: "{count} सेट" })).toBe("2 सेट");
    expect(formatTrainingCount("es", 0, "exercise")).toBe("0 ejercicios");
    expect(formatTrainingCount("es", 1, "exercise")).toBe("1 ejercicio");
    expect(formatTrainingCount("es", 2, "set")).toBe("2 series");
    expect(formatTrainingCount("es", 1, "daysPerWeek")).toBe("1 día/semana");
    const russian = { one: "{count} подход", few: "{count} подхода", many: "{count} подходов", other: "{count} подхода" };
    expect(formatCount("ru", 1, russian)).toBe("1 подход");
    expect(formatCount("ru", 2, russian)).toBe("2 подхода");
    expect(formatCount("ru", 5, russian)).toBe("5 подходов");
    const arabic = { zero: "zero {count}", one: "one {count}", two: "two {count}", few: "few {count}", many: "many {count}", other: "other {count}" };
    expect(formatCount("ar", 2, arabic)).toMatch(/^two /);
    expect(formatCount("ar", 11, arabic)).toMatch(/^many /);
  });
});
