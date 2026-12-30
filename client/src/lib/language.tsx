import { mainCopy } from "./main-copy";
import { spanishCore } from "./spanish-core";
import { hindiMain } from "./hindi-main";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

const hindi = {
  Finish: "पूरा करें",
  "Workout name": "वर्कआउट का नाम", "Workout timer": "वर्कआउट टाइमर", "Start workout": "वर्कआउट शुरू करें", Pause: "रोकें", Resume: "फिर शुरू करें", "Add exercise": "एक्सरसाइज़ जोड़ें", "Add set": "सेट जोड़ें", "No exercises added yet.": "अभी कोई एक्सरसाइज़ नहीं जोड़ी गई।", Note: "नोट", Reps: "रेप्स", Time: "समय", "Weight (kg)": "वज़न (किग्रा)", "Finish workout": "वर्कआउट पूरा करें", "Save changes": "बदलाव सेव करें",
  Home: "होम", Training: "ट्रेनिंग", Activities: "गतिविधियाँ", Insights: "इनसाइट्स", Nutrition: "पोषण", Log: "लॉग",
  Language: "भाषा", "Main navigation": "मुख्य नेविगेशन", "Add activity log": "गतिविधि दर्ज करें",
  "Recent activity": "हाल की गतिविधि", "View all": "सभी देखें", "Quick actions": "त्वरित विकल्प",
  "Today’s nutrition": "आज का पोषण", "Log food": "भोजन दर्ज करें", Calories: "कैलोरी", Protein: "प्रोटीन", Water: "पानी",
  "Log your first meal or water for today.": "आज का भोजन या पानी दर्ज करें।", "Your daily log is available in Nutrition.": "आज का विवरण पोषण में देखें।",
  "Share activity": "गतिविधि साझा करें", "Share image": "तस्वीर साझा करें", Share: "साझा करें", Save: "सेव करें", "Copy image": "तस्वीर कॉपी करें",
  "Image preview": "तस्वीर का पूर्वावलोकन", "Image format": "तस्वीर का फ़ॉर्मैट", Story: "स्टोरी", Wide: "चौड़ा", Copy: "कॉपी करें", "Save image": "तस्वीर सेव करें",
  "Choose a design": "डिज़ाइन चुनें", "Story design": "स्टोरी डिज़ाइन", "Transparent background": "पारदर्शी बैकग्राउंड", Summary: "सारांश",
  "Preparing image…": "तस्वीर तैयार हो रही है…", "Image copied.": "तस्वीर कॉपी हो गई।", "PNG download started.": "PNG डाउनलोड शुरू हुआ।",
  "Couldn’t create this image. Try a different style.": "तस्वीर नहीं बन सकी। दूसरा डिज़ाइन आज़माएँ।",
  "Activity summary": "गतिविधि का सारांश", "Copy text": "टेक्स्ट कॉपी करें", "Save as text": "टेक्स्ट सेव करें", "Summary copied.": "सारांश कॉपी हो गया।",
  Back: "वापस", Close: "बंद करें", Cancel: "रद्द करें", "View details": "विवरण देखें", "Exercise details": "एक्सरसाइज़ विवरण",
  "No activities yet": "अभी कोई गतिविधि नहीं", "Your completed sessions will appear here.": "पूरी की गई गतिविधियाँ यहाँ दिखेंगी।", "Log an activity": "गतिविधि दर्ज करें",
  "Start empty workout": "खाली वर्कआउट शुरू करें", Programs: "प्रोग्राम", Schedule: "शेड्यूल", "Saved routines": "सेव रूटीन", "New routine": "नया रूटीन", "Quick start": "जल्दी शुरू करें", "Show less": "कम दिखाएँ", "Show more": "और दिखाएँ",
  "Weekly streak": "साप्ताहिक क्रम", week: "सप्ताह", weeks: "सप्ताह", "Training log": "ट्रेनिंग लॉग",
  Exercises: "एक्सरसाइज़", Sets: "सेट", Duration: "अवधि", Distance: "दूरी", "Average pace": "औसत गति",
  "Edit activity": "गतिविधि बदलें", "Delete activity": "गतिविधि हटाएँ", "Find your starting plan": "अपना शुरुआती प्लान खोजें", "Choose your goal and training style": "अपना लक्ष्य और ट्रेनिंग शैली चुनें",
} as const;


export const languages = [
  { code: "en", name: "English" }, { code: "ja", name: "日本語" }, { code: "de", name: "Deutsch" },
  { code: "fr", name: "Français" }, { code: "es", name: "Español" }, { code: "pt-BR", name: "Português (Brasil)" },
  { code: "ko", name: "한국어" }, { code: "zh-CN", name: "简体中文" }, { code: "hi", name: "हिन्दी" },
  { code: "ar", name: "العربية" }, { code: "id", name: "Bahasa Indonesia" }, { code: "ru", name: "Русский" },
] as const;
export type Locale = typeof languages[number]["code"];
export const isLocale = (value: string | null): value is Locale => languages.some(language => language.code === value);
type LanguageContextValue = { locale: Locale; setLocale: (value: Locale) => void; t: (key: string) => string };
const LanguageContext = createContext<LanguageContextValue | null>(null);
const storageKey = "laurdo.language";

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, updateLocale] = useState<Locale>(() => {
    try { const saved = localStorage.getItem(storageKey); return isLocale(saved) ? saved : "en"; } catch { return "en"; }
  });
  const setLocale = useCallback((next: Locale) => {
    // Update document metadata before React renders locale-sensitive dates and numbers.
    document.documentElement.lang = next;
    document.documentElement.dir = next === "ar" ? "rtl" : "ltr";
    try { localStorage.setItem(storageKey, next); } catch { /* Keep the choice in memory. */ }
    updateLocale(next);
  }, []);
  const [previewTranslations, setPreviewTranslations] = useState<Record<string, Record<string, string>>>({});
  useEffect(() => {
    if (locale === "en" || locale === "hi" || locale === "es" || previewTranslations[locale]) return;
    let active = true;
    void import("./translations").then(({ translations }) => { if (active) setPreviewTranslations(translations); }).catch(() => { /* English remains available if translations cannot load. */ });
    return () => { active = false; };
  }, [locale, previewTranslations]);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
    try { localStorage.setItem(storageKey, locale); } catch { /* Language still works for this session. */ }
  }, [locale]);
  return <LanguageContext.Provider value={{ locale, setLocale, t: key => locale === "hi" ? (mainCopy.hi[key] ?? hindiMain[key] ?? (hindi as Record<string, string>)[key] ?? key) : locale === "es" ? mainCopy.es[key] ?? spanishCore[key] ?? key : previewTranslations[locale]?.[key] ?? key }}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used within LanguageProvider");
  return context;
}
