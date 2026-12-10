// src/components/AppErrorBoundary.jsx
import React from "react";

function cleanClientState() {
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

export default class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({ errorInfo });
    console.error("[AppErrorBoundary] Error renderizando CRM:", error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleCleanAndReload = () => {
    cleanClientState();
    window.setTimeout(() => {
      window.location.href = `/?clean=${Date.now()}`;
    }, 700);
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const errorMessage = this.state.error?.message || "Error desconocido";

    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-base-200 px-4 text-base-content">
        <div className="w-full max-w-2xl rounded-2xl border border-error/40 bg-base-100 p-6 shadow-2xl">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-error/15 text-error">
              <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" aria-hidden="true">
                <path
                  d="M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <div className="min-w-0 flex-1">
              <h1 className="text-xl font-bold">El CRM no pudo cargar correctamente</h1>
              <p className="mt-2 text-sm text-base-content/75">
                Se detectó un error de frontend. La app ya no queda en pantalla negra; ahora podés ver el
                error y limpiar la sesión local si el problema viene de caché.
              </p>

              <div className="mt-4 rounded-2xl border border-base-300 bg-base-200 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-base-content/55">
                  Error detectado
                </p>
                <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words text-xs text-error">
                  {errorMessage}
                </pre>
              </div>

              <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                <button type="button" className="btn btn-primary" onClick={this.handleReload}>
                  Recargar
                </button>
                <button type="button" className="btn btn-outline btn-error" onClick={this.handleCleanAndReload}>
                  Limpiar caché y reintentar
                </button>
              </div>

              <p className="mt-4 text-xs text-base-content/55">
                Si vuelve a fallar, abrí la consola del navegador y copiá el error rojo. Ese dato identifica
                el componente exacto que está rompiendo.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }
}
