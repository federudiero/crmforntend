// src/lib/theme.js
export const THEME_KEY = "crm_theme";
export const THEME_LIGHT = "crm-light";
export const THEME_DARK = "crm-dark";
export const DEFAULT_THEME = THEME_LIGHT;

const LEGACY_THEME_MAP = {
  crm: THEME_LIGHT,
  "crm-pro": THEME_LIGHT,
  nord: THEME_LIGHT,
  corporate: THEME_LIGHT,
  dim: THEME_DARK,
  night: THEME_DARK,
  dark: THEME_DARK,
  "crm-pro-dark": THEME_DARK,
};

export function normalizeTheme(theme) {
  const raw = String(theme || "").trim();
  if (!raw) return DEFAULT_THEME;
  if (raw === THEME_LIGHT || raw === THEME_DARK) return raw;
  return LEGACY_THEME_MAP[raw] || DEFAULT_THEME;
}

export function getStoredTheme() {
  try {
    return normalizeTheme(window.localStorage?.getItem(THEME_KEY));
  } catch {
    return DEFAULT_THEME;
  }
}

export function applyTheme(theme, { persist = true, notify = true } = {}) {
  const nextTheme = normalizeTheme(theme);
  const root = document.documentElement;

  root.setAttribute("data-theme", nextTheme);
  root.style.colorScheme = nextTheme === THEME_DARK ? "dark" : "light";

  if (persist) {
    try {
      window.localStorage?.setItem(THEME_KEY, nextTheme);
    } catch {
      // ignore localStorage errors
    }
  }

  if (notify) {
    window.dispatchEvent(new CustomEvent("crm-theme-change", { detail: { theme: nextTheme } }));
  }

  return nextTheme;
}

export function applyStoredTheme() {
  return applyTheme(getStoredTheme(), { persist: true, notify: false });
}

export function getNextTheme(theme) {
  return normalizeTheme(theme) === THEME_DARK ? THEME_LIGHT : THEME_DARK;
}

export function getThemeLabel(theme) {
  return normalizeTheme(theme) === THEME_DARK ? "Modo oscuro" : "Modo claro";
}
