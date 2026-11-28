import { useEffect, useState } from "react";

export const THEME_STORAGE_KEY = "studyPlanner.theme";
export const THEMES = ["system", "light", "dark"];

const readTheme = () => {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === "light" || saved === "dark" ? saved : "system";
  } catch {
    return "system";
  }
};

// The theme choice: "system" (follow the OS), "light" or "dark".
// The choice is applied as data-theme on <html>, which the CSS tokens in index.css read,
// and remembered in localStorage. "system" removes both, so the CSS media query decides.
// index.html applies the saved value before React loads, so there is no flash on reload.
export function useTheme() {
  const [theme, setTheme] = useState(readTheme);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "system") delete root.dataset.theme;
    else root.dataset.theme = theme;

    try {
      if (theme === "system") localStorage.removeItem(THEME_STORAGE_KEY);
      else localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Storage blocked: the choice still applies until the page is reloaded.
    }
  }, [theme]);

  return [theme, setTheme];
}
