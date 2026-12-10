import { useCallback, useEffect, useRef, useState } from "react";
import { auth } from "../../firebase.js";
import {
  completeCoexistence,
  createCoexistenceSession,
  getCoexistenceStatus,
  requestCoexistenceDisconnect as requestDisconnectOnServer,
} from "../../services/crmManagement.js";

function isMetaOrigin(origin) {
  try {
    const hostname = new URL(origin).hostname.toLowerCase();
    return hostname === "facebook.com" || hostname.endsWith(".facebook.com");
  } catch {
    return false;
  }
}

function fromMeta(event) {
  if (!isMetaOrigin(event.origin)) return null;
  try {
    const raw = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
    if (raw?.type !== "WA_EMBEDDED_SIGNUP") return null;
    return {
      event: String(raw.event || ""),
      wabaId: raw?.data?.waba_id || raw?.data?.wabaId || "",
      phoneNumberId: raw?.data?.phone_number_id || raw?.data?.phoneNumberId || "",
      businessId: raw?.data?.business_id || raw?.data?.businessId || "",
      errorMessage: raw?.data?.error_message || raw?.data?.errorMessage || "",
    };
  } catch {
    return null;
  }
}

function loadFacebookSdk() {
  if (window.FB) return Promise.resolve(window.FB);
  return new Promise((resolve, reject) => {
    const current = document.getElementById("facebook-jssdk");
    if (current) {
      current.addEventListener("load", () => resolve(window.FB), { once: true });
      current.addEventListener("error", () => reject(new Error("No se pudo cargar el SDK de Meta")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.id = "facebook-jssdk";
    script.src = "https://connect.facebook.net/es_LA/sdk.js";
    script.async = true;
    script.defer = true;
    script.crossOrigin = "anonymous";
    script.onload = () => window.FB ? resolve(window.FB) : reject(new Error("Meta no inicializó su SDK"));
    script.onerror = () => reject(new Error("No se pudo cargar el SDK de Meta"));
    document.body.appendChild(script);
  });
}

function formatPhone(value) {
  const digits = String(value || "").replace(/\D+/g, "");
  return digits ? `+${digits}` : "Número no informado";
}

function formatDate(value) {
  if (!value) return "Sin eventos";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Sin datos" : date.toLocaleString("es-AR");
}

function statusLabel(value) {
  return ({
    connected: "Conectado",
    disconnect_pending: "Desconexión pendiente en Meta",
    disconnected: "Desconectado",
    warning: "Requiere revisión",
    legacy: "Registro anterior sin verificación de Coexistence",
  })[value] || "Sin conexión";
}

export default function ConnectStatsWhatsApp({ metrics = null }) {
  const [connections, setConnections] = useState([]);
  const [authorized, setAuthorized] = useState(false);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const signupEvent = useRef(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getCoexistenceStatus();
      setConnections(Array.isArray(result?.connections) ? result.connections : []);
      setError("");
    } catch (requestError) {
      setError(requestError.message || "No se pudo consultar el estado de la conexión");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => {
    const handle = (event) => {
      const item = fromMeta(event);
      if (!item) return;
      signupEvent.current = item;
      if (/CANCEL/i.test(item.event)) setMessage("Cancelaste el alta en Meta. No se vinculó ningún número.");
      if (/ERROR/i.test(item.event)) setError(item.errorMessage || "Meta informó un error durante el alta.");
    };
    window.addEventListener("message", handle);
    return () => window.removeEventListener("message", handle);
  }, []);

  async function connect() {
    if (!auth.currentUser) {
      setError("La sesión expiró. Volvé a iniciar sesión.");
      return;
    }
    if (!authorized || !privacyAccepted || busy) return;
    setBusy(true);
    setError("");
    setMessage("Preparando una sesión segura con Meta…");
    signupEvent.current = null;
    try {
      const config = await createCoexistenceSession();
      const FB = await loadFacebookSdk();
      FB.init({ appId: config.appId, cookie: true, xfbml: false, version: config.version });
      setMessage("Esperando autorización en Meta…");
      FB.login(async (response) => {
        try {
          const code = response?.authResponse?.code;
          for (let index = 0; code && !signupEvent.current && index < 20; index += 1) {
            await new Promise((resolve) => setTimeout(resolve, 150));
          }
          const info = signupEvent.current;
          if (!code) {
            setMessage("Cancelaste el alta o Meta no concedió los permisos. No se vinculó ningún número.");
            return;
          }
          if (info?.event !== "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING" || !info.wabaId || !info.phoneNumberId) {
            setError(info?.errorMessage || "Meta no confirmó un número elegible para Coexistence.");
            return;
          }
          setMessage("Validando el número y la suscripción con Meta…");
          const result = await completeCoexistence({
            sessionId: config.sessionId,
            code,
            wabaId: info.wabaId,
            phoneNumberId: info.phoneNumberId,
            businessId: info.businessId,
            businessNumberAuthorized: true,
            mixedUseNoticeAccepted: true,
          });
          if (!result?.connected) throw new Error("El backend no confirmó la conexión");
          setMessage("Número verificado y conectado. Las estadísticas se actualizarán cuando Meta entregue eventos.");
          await refresh();
        } catch (requestError) {
          setError(requestError.message || "Meta rechazó la conexión");
        } finally {
          setBusy(false);
          signupEvent.current = null;
        }
      }, {
        config_id: config.configId,
        response_type: "code",
        override_default_response_type: true,
        extras: {
          setup: {},
          featureType: config.mode,
          sessionInfoVersion: config.sessionInfoVersion || "3",
        },
      });
    } catch (requestError) {
      setError(requestError.message || "No se pudo iniciar Embedded Signup");
      setBusy(false);
    }
  }

  async function requestDisconnect(connection) {
    if (!window.confirm("La desconexión se completa en WhatsApp Business y no borra las estadísticas históricas. ¿Continuar?")) return;
    setBusy(true);
    setError("");
    try {
      const result = await requestDisconnectOnServer(connection.phoneId);
      setMessage(result.instructions || "Completá la desconexión desde WhatsApp Business.");
      await refresh();
    } catch (requestError) {
      setError(requestError.message || "No se pudo registrar la solicitud de desconexión");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-base-300 bg-base-100 p-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Mi WhatsApp Business</p>
        <h3 className="mt-1 text-lg font-semibold">Conexión oficial con Meta</h3>
        <p className="mt-1 text-sm opacity-75">Seguirás atendiendo desde WhatsApp Business en el celular. El CRM registra metadatos verificables para métricas; no importa automáticamente el historial ni usa este número para el chatbot.</p>
      </div>

      {loading ? <div className="skeleton h-20 w-full" aria-label="Cargando estado de conexión" /> : null}
      {!loading && connections.length === 0 ? <div className="rounded-xl border border-dashed border-base-300 p-3 text-sm opacity-70">Todavía no hay un número vinculado.</div> : null}
      {connections.map((connection) => (
        <article key={connection.phoneId} className="rounded-xl border border-base-300 p-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-semibold">{connection.verifiedName || "WhatsApp Business"}</p>
              <p className="text-sm">{formatPhone(connection.displayPhoneNumber)}</p>
              <p className="mt-1 text-xs opacity-60">Phone Number ID: {connection.phoneId}</p>
            </div>
            <span className={`badge ${connection.status === "connected" ? "badge-success" : connection.status === "warning" ? "badge-warning" : "badge-ghost"}`}>{statusLabel(connection.status)}</span>
          </div>
          <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div><dt className="opacity-60">Vinculado</dt><dd>{formatDate(connection.connectedAt)}</dd></div>
            <div><dt className="opacity-60">Último evento</dt><dd>{formatDate(connection.lastEventAt || connection.lastWebhookAt)}</dd></div>
            <div><dt className="opacity-60">Tipo de evento</dt><dd>{connection.lastEventType || "Aún sin eventos"}</dd></div>
            <div><dt className="opacity-60">Sincronización</dt><dd>{connection.sync?.history === "not_requested_privacy" ? "Historial no importado" : `${connection.sync?.history || "Sin datos"}${connection.sync?.progress != null ? ` · ${connection.sync.progress}%` : ""}`}</dd></div>
          </dl>
          {connection.warningCode ? <p className="alert alert-warning mt-3 py-2 text-xs">Meta informó: {connection.warningCode}</p> : null}
          {connection.mode === "coexistence" && connection.status !== "disconnected" ? <button type="button" className="btn btn-ghost btn-xs mt-3" disabled={busy || connection.status === "disconnect_pending"} onClick={() => requestDisconnect(connection)}>{connection.status === "disconnect_pending" ? "Finalizá la baja en WhatsApp Business" : "Solicitar desconexión"}</button> : null}
        </article>
      ))}

      {metrics ? <div className="grid gap-2 text-sm sm:grid-cols-3">
        <div className="rounded-xl bg-base-200 p-3"><span className="block text-xs opacity-60">Oportunidades</span><strong>{metrics.opportunities ?? 0}</strong></div>
        <div className="rounded-xl bg-base-200 p-3"><span className="block text-xs opacity-60">Respuestas verificadas</span><strong>{metrics.verifiedResponses ?? 0}</strong></div>
        <div className="rounded-xl bg-base-200 p-3"><span className="block text-xs opacity-60">Sin respuesta medible</span><strong>{metrics.withoutVerifiedResponse ?? 0}</strong></div>
      </div> : null}

      <div className="space-y-2 rounded-xl bg-base-200 p-3">
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="checkbox checkbox-sm" checked={authorized} onChange={(event) => setAuthorized(event.target.checked)} /> Confirmo que la empresa autorizó conectar este número.</label>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="checkbox checkbox-sm" checked={privacyAccepted} onChange={(event) => setPrivacyAccepted(event.target.checked)} /> Comprendo que Meta puede entregar metadatos de actividad y que no toda conversación puede clasificarse como comercial.</label>
      </div>
      <button type="button" className="btn btn-primary btn-sm" disabled={busy || !authorized || !privacyAccepted} onClick={connect}>{busy ? "Conectando…" : "Conectar WhatsApp Business"}</button>
      {message ? <p className="text-sm" role="status">{message}</p> : null}
      {error ? <p className="alert alert-error py-2 text-sm" role="alert">{error}</p> : null}
    </section>
  );
}
