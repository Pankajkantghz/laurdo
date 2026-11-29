import { useEffect } from "react";

export const useSystemTheme = () => {
  useEffect(() => {
    const preference = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      document.documentElement.dataset.theme = preference.matches ? "dark" : "light";
      document.querySelectorAll('meta[name="theme-color"]').forEach(meta => meta.setAttribute("content", preference.matches ? "#000000" : "#f6f6f8"));
    };
    apply();
    preference.addEventListener("change", apply);
    return () => preference.removeEventListener("change", apply);
  }, []);
};
