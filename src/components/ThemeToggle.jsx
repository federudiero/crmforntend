// src/components/ThemeToggle.jsx
import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import {
  applyTheme,
  getNextTheme,
  getStoredTheme,
  getThemeLabel,
  THEME_DARK,
} from "../lib/theme.js";

export default function ThemeToggle({ className = "", showText = true, size = "sm" }) {
  const [theme, setTheme] = useState(() => getStoredTheme());
  const isDark = theme === THEME_DARK;
  const nextTheme = getNextTheme(theme);

  useEffect(() => {
    const onThemeChange = (event) => {
      setTheme(event?.detail?.theme || getStoredTheme());
    };

    const onStorage = (event) => {
      if (event.key === "crm_theme") setTheme(getStoredTheme());
    };

    window.addEventListener("crm-theme-change", onThemeChange);
    window.addEventListener("storage", onStorage);

    return () => {
      window.removeEventListener("crm-theme-change", onThemeChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const handleToggle = () => {
    setTheme(applyTheme(nextTheme));
  };

  const label = isDark ? "Claro" : "Oscuro";
  const title = isDark ? "Cambiar a modo claro" : "Cambiar a modo oscuro";

  return (
    <button
      type="button"
      onClick={handleToggle}
      className={[
        "btn btn-outline theme-toggle border-base-300 bg-base-100/80 text-base-content hover:bg-base-200",
        size === "xs" ? "btn-xs" : "btn-sm",
        showText ? "gap-2" : "btn-square",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      title={title}
      aria-label={title}
      aria-pressed={isDark}
    >
      {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      {showText && <span className="hidden sm:inline">{label}</span>}
      <span className="sr-only">{getThemeLabel(theme)}</span>
    </button>
  );
}
