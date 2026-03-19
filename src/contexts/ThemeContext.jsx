import { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react";

const STORAGE_KEY = "nakamigos_theme";

const themes = [
  {
    id: "midnight",
    label: "Midnight",
    vars: {
      "--bg": "#070810",
      "--surface": "#0d0e16",
      "--surface-glass": "rgba(12, 14, 22, 0.6)",
      "--surface-hover": "#12131d",
      "--border": "rgba(100, 160, 235, 0.06)",
      "--border-gold": "rgba(100, 160, 235, 0.1)",
      "--text": "#e0e8f0",
      "--text-dim": "#5a6a80",
      "--text-muted": "#3a4558",
      "--text-faint": "#2a3345",
      "--card": "#0a0b14",
      "--card-hover": "#0f1018",
      "--modal-bg": "rgba(4, 5, 12, 0.92)",
    },
  },
  {
    id: "sovereign",
    label: "Sovereign",
    vars: {
      "--bg": "#0a0e1a",
      "--surface": "#0f1426",
      "--surface-glass": "rgba(15, 20, 38, 0.7)",
      "--surface-hover": "#141a30",
      "--border": "rgba(200, 170, 100, 0.08)",
      "--border-gold": "rgba(200, 170, 100, 0.15)",
      "--text": "#e8dcc8",
      "--text-dim": "#8a7e6a",
      "--text-muted": "#5a5040",
      "--text-faint": "#3a3228",
      "--card": "#0d1220",
      "--card-hover": "#121830",
      "--modal-bg": "rgba(10, 14, 26, 0.92)",
    },
  },
];

const themeIds = themes.map((t) => t.id);

function getInitialTheme() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && themeIds.includes(stored)) {
      return stored;
    }
  } catch {
    // localStorage unavailable
  }

  return "midnight";
}

function applyTheme(themeId) {
  const themeDef = themes.find((t) => t.id === themeId);
  if (!themeDef) return;

  const root = document.documentElement;
  Object.entries(themeDef.vars).forEach(([prop, value]) => {
    root.style.setProperty(prop, value);
  });

  // Remove all theme classes, then add the active one
  themeIds.forEach((id) => document.body.classList.remove(`theme-${id}`));
  document.body.classList.add(`theme-${themeId}`);
}

const ThemeContext = createContext(undefined);

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(getInitialTheme);

  const setTheme = useCallback((nextTheme) => {
    if (!themeIds.includes(nextTheme)) return;
    setThemeState(nextTheme);
  }, []);

  const cycleTheme = useCallback(() => {
    setThemeState((current) => {
      const idx = themeIds.indexOf(current);
      return themeIds[(idx + 1) % themeIds.length];
    });
  }, []);

  // Apply CSS variables and body class whenever theme changes
  useEffect(() => {
    applyTheme(theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // localStorage unavailable
    }
  }, [theme]);

  const value = useMemo(
    () => ({ theme, setTheme, themes, cycleTheme }),
    [theme, setTheme, cycleTheme]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
