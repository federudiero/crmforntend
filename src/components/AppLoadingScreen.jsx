// src/components/AppLoadingScreen.jsx
import { useEffect, useState } from "react";

function clearLocalClientState() {
  try {
    window.localStorage?.clear?.();
  } catch (error) {
    console.warn("No se pudo limpiar localStorage:", error?.message || error);
  }

  try {
    window.sessionStorage?.clear?.();
  } catch (error) {
    console.warn("No se pudo limpiar sessionStorage:", error?.message || error);
  }

  try {
    if ("caches" in window) {
      window.caches.keys().then((keys) => keys.forEach((key) => window.caches.delete(key)));
    }
  } catch (error) {
    console.warn("No se pudo limpiar Cache Storage:", error?.message || error);
  }

  try {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => registrations.forEach((registration) => registration.unregister()));
    }
  } catch (error) {
    console.warn("No se pudo desregistrar Service Worker:", error?.message || error);
  }
}

export default function AppLoadingScreen({
  title = "Cargando CRM",
  message = "Preparando la aplicación…",
  showTroubleshootingAfterMs = 10000,
}) {
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowHelp(true), showTroubleshootingAfterMs);
    return () => window.clearTimeout(timer);
  }, [showTroubleshootingAfterMs]);

  const handleReload = () => {
    window.location.reload();
  };

  const handleCleanAndReload = () => {
    clearLocalClientState();
    window.setTimeout(() => {
      window.location.href = `/?clean=${Date.now()}`;
    }, 700);
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-base-200 px-4 text-base-content">
      <div className="w-full max-w-md rounded-2xl border border-base-300 bg-base-100 p-6 shadow-2xl">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary">
            <svg className="h-6 w-6 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-80"
                fill="currentColor"
                d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
              />
            </svg>
          </div>

          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-bold">{title}</h1>
            <p className="mt-1 text-sm text-base-content/70">{message}</p>
          </div>
        </div>

        {showHelp && (
          <div className="mt-5 rounded-2xl border border-warning/40 bg-warning/10 p-4 text-sm">
            <p className="font-semibold text-warning">La carga está tardando más de lo normal.</p>
            <p className="mt-2 text-base-content/75">
              Puede ser caché vieja del navegador, sesión local dañada o una validación de acceso trabada.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button type="button" className="btn btn-sm btn-outline" onClick={handleReload}>
                Recargar
              </button>
              <button type="button" className="btn btn-sm btn-warning" onClick={handleCleanAndReload}>
                Limpiar y reintentar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
