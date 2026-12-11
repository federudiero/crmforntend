import { useCallback, useEffect, useRef, useState } from "react";
import { auth } from "../../firebase.js";
import {
  completeCoexistence,
  createCoexistenceSession,
  getCoexistenceStatus,
  requestCoexistenceDisconnect as requestDisconnectOnServer,
} from "../../services/crmManagement.js";
import {
  createEmbeddedSignupCoordinator,
  createFacebookLoginCallback,
  createPopupOpeningGuard,
  isUsableSignupSession,
  loadFacebookSdk,
  openEmbeddedSignup,
  parseEmbeddedSignupMessage,
} from "../../lib/embeddedSignup.js";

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
  const [preparing, setPreparing] = useState(false);
  const [prepared, setPrepared] = useState(false);
  const [loading, setLoading] = useState(true);
  const sessionConfig = useRef(null);
  const facebookSdk = useRef(null);
  const preparation = useRef(null);
  const signupAttempt = useRef(null);
  const popupGuard = useRef(null);
  const mounted = useRef(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getCoexistenceStatus();
      const rows = Array.isArray(result?.connections) ? result.connections : [];
      setConnections(rows);
      setError("");
      return rows;
    } catch (requestError) {
      setError(requestError.message || "No se pudo consultar el estado de la conexión");
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const prepareConnection = useCallback(async () => {
    if (!auth.currentUser) {
      setError("La sesión expiró. Volvé a iniciar sesión.");
      return false;
    }
    if (isUsableSignupSession(sessionConfig.current) && facebookSdk.current) {
      setPrepared(true);
      return true;
    }
    if (preparation.current) return preparation.current;

    setPreparing(true);
    setPrepared(false);
    setError("");
    setMessage("Preparando una sesión segura con Meta…");
    const currentPreparation = (async () => {
      try {
        let config = sessionConfig.current;
        if (!isUsableSignupSession(config)) {
          config = await createCoexistenceSession();
          if (!isUsableSignupSession(config)) throw new Error("El backend entregó una sesión inválida o próxima a vencer");
          sessionConfig.current = config;
        }
        facebookSdk.current = await loadFacebookSdk({ appId: config.appId, version: config.version });
        if (mounted.current) {
          setPrepared(true);
          setMessage("La conexión segura está lista. Podés abrir Meta.");
        }
        return true;
      } catch (requestError) {
        if (mounted.current) {
          setPrepared(false);
          setError(requestError.message || "No se pudo preparar Embedded Signup");
        }
        return false;
      } finally {
        preparation.current = null;
        if (mounted.current) setPreparing(false);
      }
    })();
    preparation.current = currentPreparation;
    return currentPreparation;
  }, []);

  useEffect(() => {
    if (authorized && privacyAccepted) void prepareConnection();
  }, [authorized, privacyAccepted, prepareConnection]);

  useEffect(() => {
    mounted.current = true;
    const handle = (event) => {
      const item = parseEmbeddedSignupMessage(event);
      if (item) signupAttempt.current?.acceptMessage(item);
    };
    window.addEventListener("message", handle);
    return () => {
      mounted.current = false;
      popupGuard.current?.cancel();
      popupGuard.current = null;
      signupAttempt.current?.cancel();
      signupAttempt.current = null;
      window.removeEventListener("message", handle);
    };
  }, []);

  const closeAttempt = useCallback(() => {
    popupGuard.current?.cancel();
    popupGuard.current = null;
    signupAttempt.current?.cancel();
    signupAttempt.current = null;
    setBusy(false);
  }, []);

  const finishConnection = useCallback(async (config, info) => {
    setMessage("Validando el número, su propiedad y la suscripción con Meta…");
    setError("");
    try {
      const result = await completeCoexistence({
        sessionId: config.sessionId,
        code: info.code,
        wabaId: info.wabaId,
        phoneNumberId: info.phoneNumberId,
        businessId: info.businessId,
        businessNumberAuthorized: true,
        mixedUseNoticeAccepted: true,
      });
      if (!result?.connected || result?.connection?.phoneId !== info.phoneNumberId) {
        throw new Error("El backend no confirmó la conexión del número autorizado");
      }
      setMessage("Número verificado y conectado. Las estadísticas se actualizarán cuando Meta entregue eventos.");
      await refresh();
    } catch (requestError) {
      const rows = await refresh();
      const confirmed = rows.some((row) => row.phoneId === info.phoneNumberId && row.status === "connected");
      if (confirmed) {
        setMessage("Número verificado y conectado. El CRM confirmó el alta después de recuperar el estado.");
        setError("");
      } else {
        setError(requestError.message || "Meta o el backend rechazaron la conexión");
      }
    } finally {
      sessionConfig.current = null;
      facebookSdk.current = null;
      setPrepared(false);
      closeAttempt();
    }
  }, [closeAttempt, refresh]);

  function connect() {
    if (!auth.currentUser) {
      setError("La sesión expiró. Volvé a iniciar sesión.");
      return;
    }
    if (!authorized || !privacyAccepted || busy) return;
    const config = sessionConfig.current;
    const FB = facebookSdk.current;
    if (!prepared || !FB || !isUsableSignupSession(config)) {
      sessionConfig.current = null;
      facebookSdk.current = null;
      setPrepared(false);
      void prepareConnection();
      return;
    }

    setBusy(true);
    setError("");
    setMessage("Esperando autorización en Meta…");
    const coordinator = createEmbeddedSignupCoordinator({
      onReady: (info) => { void finishConnection(config, info); },
      onCancel: () => {
        setMessage("Cancelaste el alta en Meta. No se vinculó ningún número.");
        closeAttempt();
      },
      onError: (signupError) => {
        setError(signupError.message || "Meta informó un error durante el alta.");
        closeAttempt();
      },
      onWaiting: () => setMessage("Meta confirmó una parte del alta. Esperando los datos restantes…"),
    });
    signupAttempt.current = coordinator;
    try {
      popupGuard.current = createPopupOpeningGuard({
        onOpened: () => {
          popupGuard.current = null;
          if (mounted.current) setMessage("Meta se abrió en una ventana segura. Completá o cancelá el proceso allí.");
        },
        onBlocked: () => {
          popupGuard.current = null;
          if (mounted.current) {
            setError("No se detectó la ventana de Meta. Si no aparece, permití ventanas emergentes, elegí Cancelar espera y volvé a intentarlo.");
          }
        },
      });
      openEmbeddedSignup(FB, createFacebookLoginCallback(coordinator), config);
    } catch (requestError) {
      setError(requestError.message || "No se pudo iniciar Embedded Signup");
      closeAttempt();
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
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary btn-sm" disabled={busy || preparing || !authorized || !privacyAccepted} onClick={connect}>
          {busy ? "Conectando…" : preparing ? "Preparando conexión…" : prepared ? "Conectar WhatsApp Business" : "Reintentar preparación"}
        </button>
        {busy ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => {
          setMessage("Cancelaste la espera. Si Meta se abrió en otra ventana, cerrala antes de reintentar.");
          closeAttempt();
        }}>Cancelar espera</button> : null}
      </div>
      {message ? <p className="text-sm" role="status">{message}</p> : null}
      {error ? <p className="alert alert-error py-2 text-sm" role="alert">{error}</p> : null}
    </section>
  );
}
