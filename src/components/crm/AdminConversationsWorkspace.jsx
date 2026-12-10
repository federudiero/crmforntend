import { createElement, useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock3, MessageCircle, RefreshCw, Search, ShoppingCart, Smartphone, Users } from "lucide-react";
import { getCrmDashboard } from "../../services/crmManagement.js";
import { CRM_STATUS_TONES, formatDateTime, formatDuration, statusLabel } from "../../lib/crmManagement.js";
import CrmContactDetail from "./CrmContactDetail.jsx";

function Metric({ icon, label, value, detail }) {
  return <article className="rounded-xl border border-base-300 bg-base-100 p-3">
    <div className="flex items-start justify-between gap-2"><div><p className="text-xs opacity-60">{label}</p><p className="mt-1 text-xl font-bold tabular-nums">{value}</p></div>{createElement(icon, { className: "h-4 w-4 text-primary" })}</div>
    {detail ? <p className="mt-1 text-xs opacity-60">{detail}</p> : null}
  </article>;
}

export default function AdminConversationsWorkspace() {
  const [data, setData] = useState(null);
  const [channel, setChannel] = useState("central");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await getCrmDashboard({ period: "all", scope: "current", seller: "all", status: "all" }));
    } catch (cause) {
      setError(cause?.message || "No se pudieron consultar los canales de atención.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const centralPhoneId = String(data?.centralInbox?.phoneId || "");
  const centralConfigured = data?.channelMetrics?.centralConfigured === true;
  const individualConfigured = data?.channelMetrics?.individualConfigured === true;
  const channelAvailable = channel === "central" ? centralConfigured : individualConfigured;
  const individualPhoneIds = useMemo(() => new Set(
    (data?.channelMetrics?.individualPhoneIds || data?.channelMetrics?.individualByPhone?.map((item) => item.phoneId) || [])
      .map((phoneId) => String(phoneId))
  ), [data?.channelMetrics?.individualPhoneIds, data?.channelMetrics?.individualByPhone]);
  useEffect(() => {
    if (data && channel === "central" && !centralConfigured && individualConfigured) setChannel("individual");
  }, [data, channel, centralConfigured, individualConfigured]);
  const contacts = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("es");
    return (data?.contacts || []).filter((contact) => {
      const phoneId = String(contact.wabaPhoneId || contact.businessPhoneId || "");
      if (channel === "central" && (!centralPhoneId || phoneId !== centralPhoneId)) return false;
      if (channel === "individual" && !individualPhoneIds.has(phoneId)) return false;
      if (!term) return true;
      return [contact.name, contact.phone, contact.assignedToName, contact.source, contact.campaign, contact.lastMessageText]
        .some((value) => String(value || "").toLocaleLowerCase("es").includes(term));
    });
  }, [centralPhoneId, channel, data?.contacts, individualPhoneIds, query]);
  const metrics = data?.channelMetrics?.[channel] || {};
  const connectedNumbers = useMemo(() => {
    const byPhone = new Map((data?.channelMetrics?.individualByPhone || []).map((item) => [String(item.phoneId), item]));
    return (data?.coexistenceConnections || []).map((connection) => ({
      ...connection,
      metrics: byPhone.get(String(connection.phoneId)) || {},
    }));
  }, [data?.channelMetrics?.individualByPhone, data?.coexistenceConnections]);

  return <div className="space-y-5" data-testid="admin-conversations-workspace">
    <header className="rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/10 via-base-100 to-accent/10 p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Conversaciones</p><h2 className="mt-2 text-2xl font-bold md:text-3xl">Canales de atención</h2><p className="mt-2 max-w-3xl text-sm opacity-70">Chat central Cloud API y métricas de WhatsApp Business individuales, sin mezclar historiales ni identidades.</p></div>
        <button type="button" className="btn btn-sm btn-outline" onClick={load} disabled={loading}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Actualizar</button>
      </div>
    </header>

    <nav className="grid gap-2 rounded-2xl border border-base-300 bg-base-100 p-2 sm:grid-cols-2" aria-label="Canales de conversaciones">
      <button type="button" onClick={() => { setChannel("central"); setSelectedId(""); }} aria-current={channel === "central" ? "page" : undefined} className={`flex min-h-14 items-center gap-3 rounded-xl px-4 text-left ${channel === "central" ? "bg-primary text-primary-content" : "hover:bg-base-200"}`}><MessageCircle className="h-5 w-5" /><span><strong className="block">Chat central</strong><span className="text-xs opacity-70">Cloud API · chatbot y atención humana</span></span></button>
      <button type="button" onClick={() => { setChannel("individual"); setSelectedId(""); }} aria-current={channel === "individual" ? "page" : undefined} className={`flex min-h-14 items-center gap-3 rounded-xl px-4 text-left ${channel === "individual" ? "bg-primary text-primary-content" : "hover:bg-base-200"}`}><Smartphone className="h-5 w-5" /><span><strong className="block">WhatsApp Business de vendedores</strong><span className="text-xs opacity-70">Estadísticas verificadas, sin conversaciones personales</span></span></button>
    </nav>

    {error ? <div role="alert" className="alert alert-error"><span>{error}</span></div> : null}
    {data && !channelAvailable ? <div role="status" className="alert alert-warning text-sm"><span>{channel === "central" ? "El chat central no está configurado. Sus métricas y contactos no están disponibles." : "No hay números individuales verificados y autorizados. Sus métricas y contactos no están disponibles."}</span></div> : null}

    {channelAvailable ? <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      <Metric icon={Users} label="Oportunidades" value={metrics.opportunities ?? 0} detail="Operación nueva" />
      <Metric icon={CheckCircle2} label="Respuestas verificadas" value={metrics.verifiedResponses ?? 0} detail="Eventos confirmados" />
      <Metric icon={Clock3} label="Sin respuesta verificada" value={metrics.withoutVerifiedResponse ?? 0} detail="No implica falta de atención" />
      <Metric icon={ShoppingCart} label="Ventas" value={metrics.sold ?? 0} detail="Cierres comerciales" />
      <Metric icon={Clock3} label="Primera respuesta" value={metrics.responseAverageSeconds == null ? "Sin medición" : formatDuration(metrics.responseAverageSeconds)} detail="Promedio verificado" />
    </section> : null}

    <section className={`rounded-2xl border p-4 text-sm ${channel === "central" ? "border-info/30 bg-info/10" : "border-success/30 bg-success/10"}`}>
      {channel === "central" ? <><strong>Chat central.</strong> Muestra únicamente mensajes comerciales capturados para el número central. La respuesta desde el CRM sigue bloqueada si el backend no habilitó el piloto, no se tomó control o venció la ventana de 24 horas.{!data?.centralInbox?.captureEnabled ? <p className="mt-2">La captura de mensajes nuevos está desactivada actualmente.</p> : null}</> : <><strong>WhatsApp Business individual.</strong> El CRM registra métricas y oportunidades comerciales autorizadas. No importa ni muestra conversaciones personales de los vendedores.</>}
    </section>

    {channel === "individual" ? <section className="rounded-2xl border border-base-300 bg-base-100 p-4"><h3 className="font-semibold">Conexiones individuales</h3><p className="mt-1 text-xs opacity-60">Estado confirmado por backend, último evento y métricas verificables por número.</p><div className="mt-3 overflow-x-auto"><table className="table table-sm"><thead><tr><th>Número / vendedor</th><th>Estado</th><th>Último evento</th><th>Sincronización</th><th>Oportunidades</th><th>Respuestas</th><th>Ventas</th><th>Respuesta promedio</th></tr></thead><tbody>{connectedNumbers.map((item) => <tr key={item.phoneId}><td><strong>{item.verifiedName || item.displayPhoneNumber || "Sin nombre"}</strong><div className="font-mono text-xs opacity-60">{item.phoneId}</div><div className="text-xs opacity-60">{item.ownerEmail || "Sin vendedor"}</div></td><td><span className={`badge badge-sm ${item.status === "connected" ? "badge-success" : item.status === "warning" ? "badge-warning" : "badge-ghost"}`}>{item.status === "connected" ? "Conectado" : item.status === "disconnect_pending" ? "Baja pendiente" : item.status === "disconnected" ? "Desconectado" : "Revisar"}</span></td><td>{formatDateTime(item.lastEventAt || item.lastWebhookAt)}<div className="text-xs opacity-60">{item.lastEventType || "Sin eventos"}</div></td><td>{item.sync?.history === "not_requested_privacy" ? "Historial no importado" : item.sync?.history || "Sin datos"}</td><td>{item.metrics.opportunities ?? 0}</td><td>{item.metrics.verifiedResponses ?? 0}</td><td>{item.metrics.sold ?? 0}</td><td>{item.metrics.responseAverageSeconds == null ? "Sin medición" : formatDuration(item.metrics.responseAverageSeconds)}</td></tr>)}</tbody></table>{!connectedNumbers.length ? <p className="p-6 text-center text-sm opacity-60">No hay conexiones de Coexistence verificadas.</p> : null}</div></section> : null}

    {channelAvailable ? <section className="overflow-hidden rounded-2xl border border-base-300 bg-base-100 shadow-sm">
      <div className="border-b border-base-300 p-3"><label className="input input-bordered flex items-center gap-2"><Search className="h-4 w-4 opacity-50" /><input className="grow" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar cliente, teléfono, vendedor u origen" /></label><p className="mt-2 text-xs opacity-60">{contacts.length} oportunidades visibles en este canal{data?.coverage?.conversationsTruncated ? " · respuesta limitada por el backend" : ""}</p></div>
      {loading && !data ? <div className="grid h-52 place-items-center"><span className="loading loading-spinner loading-lg" /></div> : null}
      {!loading && !contacts.length ? <div className="p-10 text-center text-sm opacity-60">No hay oportunidades disponibles para este canal.</div> : null}
      {contacts.length ? <div className="max-h-[620px] overflow-auto"><table className="table table-sm table-pin-rows"><thead><tr><th>Contacto</th><th>Vendedor</th><th>Estado</th><th>Última actividad</th><th>Origen</th><th>{channel === "central" ? "Chatbot" : "Respuesta"}</th><th /></tr></thead><tbody>{contacts.map((contact) => <tr key={contact.id}><td><strong>{contact.name || "Sin nombre"}</strong><div className="text-xs opacity-60">{contact.phone || "Sin teléfono"}</div></td><td>{contact.assignedToName || contact.assignedToEmail || "Sin asignar"}</td><td><span className={`badge badge-sm ${CRM_STATUS_TONES[contact.gestionStatus] || "badge-ghost"}`}>{statusLabel(contact.gestionStatus)}</span></td><td>{formatDateTime(contact.lastInboundAt || contact.lastMessageAt)}</td><td>{contact.campaign || contact.source || "Sin atribución"}</td><td>{channel === "central" ? (contact.chatbotStatus || "Sin sesión") : (contact.hasConfirmedResponse ? "Verificada" : "Sin medición")}</td><td><button type="button" className="btn btn-xs btn-outline" onClick={() => setSelectedId(contact.id)}>Ficha</button></td></tr>)}</tbody></table></div> : null}
    </section> : null}

    {selectedId ? <CrmContactDetail conversationId={selectedId} isAdmin vendors={data?.options?.vendors || []} onClose={() => setSelectedId("")} onChanged={load} /> : null}
  </div>;
}
