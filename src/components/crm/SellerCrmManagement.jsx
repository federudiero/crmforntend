import { createElement, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  MessageCircle,
  RefreshCw,
  Search,
  ShoppingCart,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { getCrmDashboard } from "../../services/crmManagement.js";
import {
  CRM_STATUS_OPTIONS,
  CRM_STATUS_TONES,
  formatDateTime,
  formatDuration,
  formatPercent,
  isOverdue,
  isToday,
  statusLabel,
  waitingLabel,
} from "../../lib/crmManagement.js";
import CrmContactDetail from "./CrmContactDetail.jsx";
import ConnectStatsWhatsApp from "./ConnectStatsWhatsApp.jsx";

function Metric({ icon, label, value, detail, tone = "primary" }) {
  const toneClass = {
    primary: "bg-primary/10 text-primary",
    success: "bg-success/10 text-success",
    warning: "bg-warning/10 text-warning",
    error: "bg-error/10 text-error",
    accent: "bg-accent/10 text-accent",
  }[tone] || "bg-primary/10 text-primary";
  return (
    <div className="p-4 border shadow-sm rounded-2xl border-base-300 bg-base-100">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wide uppercase opacity-60">{label}</p>
          <p className="mt-2 text-2xl font-bold tabular-nums">{value}</p>
        </div>
        <div className={`flex items-center justify-center w-10 h-10 rounded-xl ${toneClass}`}>
          {createElement(icon, { className: "w-5 h-5" })}
        </div>
      </div>
      {detail ? <p className="mt-2 text-xs opacity-60">{detail}</p> : null}
    </div>
  );
}

function operationalWaitingLabel(contact) {
  if (!contact?.chatbotTransferredAt) return waitingLabel(contact);
  const start = new Date(contact.chatbotTransferredAt).getTime();
  const end = contact.firstSellerResponseAt ? new Date(contact.firstSellerResponseAt).getTime() : Date.now();
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return "—";
  return `${contact.firstSellerResponseAt ? "Respondido en" : "Esperando"} ${formatDuration((end - start) / 1000)}`;
}

export default function SellerCrmManagement({
  initialConversationId = "",
  onConversationChange,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [channelView, setChannelView] = useState("central");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(initialConversationId || "");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await getCrmDashboard({}));
    } catch (loadError) {
      setError(loadError?.message || "No se pudo cargar tu panel comercial.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setSelectedId(initialConversationId || "");
  }, [initialConversationId]);

  const centralPhoneId = data?.centralInbox?.phoneId || null;
  const centralConfigured = data?.channelMetrics?.centralConfigured === true;
  const individualConfigured = data?.channelMetrics?.individualConfigured === true;
  const individualPhoneIds = useMemo(
    () => new Set(
      (data?.channelMetrics?.individualPhoneIds || data?.channelMetrics?.individualByPhone?.map((item) => item.phoneId) || [])
        .map((phoneId) => String(phoneId))
    ),
    [data?.channelMetrics?.individualPhoneIds, data?.channelMetrics?.individualByPhone]
  );
  useEffect(() => {
    if (data && channelView === "central" && !centralConfigured && individualConfigured) setChannelView("individual");
  }, [data, channelView, centralConfigured, individualConfigured]);
  const contacts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (data?.contacts || []).filter((contact) => {
      const contactPhoneId = String(contact.wabaPhoneId || contact.businessPhoneId || "");
      if (channelView === "central" && (!centralPhoneId || contactPhoneId !== centralPhoneId)) return false;
      if (channelView === "individual" && !individualPhoneIds.has(contactPhoneId)) return false;
      if (statusFilter === "overdue" && !isOverdue(contact)) return false;
      if (
        statusFilter === "followup_today" &&
        (!contact.followUpAt || contact.followUpCompleted || !isToday(contact.followUpAt))
      ) return false;
      if (statusFilter === "claimable" && !contact.claimable) return false;
      if (statusFilter === "chatbot_orders" && !contact.chatbotOrderConfirmed) return false;
      if (statusFilter === "chatbot_ready" && !["READY_FOR_HUMAN", "ERROR"].includes(contact.chatbotStatus)) return false;
      if (statusFilter === "chatbot_no_response" && (!contact.chatbotTransferredAt || contact.firstSellerResponseAt)) return false;
      if (statusFilter === "chatbot_assigned" && (!contact.chatbotTransferredAt || (!contact.assignedToUid && !contact.assignedToEmail))) return false;
      if (statusFilter === "chatbot_human_active" && contact.chatbotStatus !== "HUMAN_ACTIVE") return false;
      if (
        !["all", "overdue", "followup_today", "claimable", "chatbot_orders", "chatbot_ready", "chatbot_no_response", "chatbot_assigned", "chatbot_human_active"].includes(statusFilter) &&
        contact.gestionStatus !== statusFilter
      ) {
        return false;
      }
      if (!query) return true;
      return [
        contact.name,
        contact.phone,
        contact.source,
        contact.campaign,
        contact.lastMessageText,
        contact.chatbotProduct,
        contact.chatbotLocality,
        contact.chatbotAddress,
        ...(contact.labels || []),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [data?.contacts, search, statusFilter, channelView, centralPhoneId, individualPhoneIds]);

  const metrics = data?.metrics || {};
  const openContact = (id) => {
    setSelectedId(id);
    onConversationChange?.(id);
  };
  const closeContact = () => {
    setSelectedId("");
    onConversationChange?.("");
  };

  return (
    <div className="h-full overflow-y-auto bg-base-200" data-testid="seller-crm-management">
      <div className="w-full max-w-[1600px] p-3 mx-auto space-y-4 md:p-6">
        <div role="status" className="rounded-xl border border-primary/30 bg-primary/10 p-3 text-sm">
          <strong>Operación nueva.</strong> Las estadísticas y contactos del CRM anterior quedan fuera de esta bandeja.
          {data?.operation?.operationalStartAt ? ` Inicio: ${formatDateTime(data.operation.operationalStartAt)}.` : " El administrador debe configurar la fecha de inicio en backend."}
        </div>
        <section className="p-4 border shadow-sm rounded-2xl border-success/25 bg-success/10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-success">Gestión comercial</h2>
              <p className="mt-1 text-sm opacity-75">
                Gestioná estados, notas y seguimientos acá. Las respuestas se realizan principalmente desde WhatsApp Business.
              </p>
            </div>
            <button className="btn btn-sm btn-outline" onClick={load} disabled={loading}>
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Actualizar
            </button>
          </div>
        </section>

        <nav className="flex flex-wrap gap-2 rounded-xl border border-base-300 bg-base-100 p-2" aria-label="Canales de atención">
          {[
            ["central", "Chat central · Bot y asesor"],
            ["individual", "Mi WhatsApp · Estadísticas"],
            ["all", "Gestión comercial · Todos"],
          ].map(([value, label]) => (
            <button key={value} type="button" className={`btn btn-sm ${channelView === value ? "btn-primary" : "btn-ghost"}`}
              aria-pressed={channelView === value} onClick={() => { setChannelView(value); setStatusFilter("all"); setSelectedId(""); onConversationChange?.(""); }}>
              {label}
            </button>
          ))}
        </nav>
        {channelView === "individual" ? <ConnectStatsWhatsApp metrics={data?.channelMetrics?.individual} /> : null}
        {channelView === "central" ? (
          <div role="status" className="rounded-xl border border-info/30 bg-info/10 p-3 text-sm">
            <strong>Atención desde el número central.</strong> Acá encontrás las conversaciones asignadas a este canal y podés tomar el control de las derivaciones del chatbot.
            Las respuestas humanas desde el CRM dependen de la habilitación del envío central; nunca se usan los números individuales de los vendedores.
            {!centralPhoneId ? <p className="mt-2 font-medium">Falta configurar CRM_CENTRAL_PHONE_ID en el backend. No se mezclarán conversaciones de otros números.</p> : null}
            {centralPhoneId && !data?.centralInbox?.captureEnabled ? <p className="mt-2">El historial de mensajes nuevos está inactivo. Se habilita por separado después de validar el número central y la privacidad.</p> : null}
          </div>
        ) : null}
        {channelView === "individual" && !individualConfigured ? <p className="alert alert-warning text-sm">Todavía no hay un WhatsApp Business individual verificado y autorizado para tu usuario. Podés iniciar la conexión sin configurar un número central.</p> : null}
        {channelView === "individual" ? <p className="text-sm opacity-70">Las consultas de tu WhatsApp Business se miden con eventos de Meta. Esta pestaña no guarda conversaciones personales ni envía mensajes desde el CRM.</p> : null}


        {error ? <div className="alert alert-error"><span>{error}</span></div> : null}

        {channelView === "all" ? <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
          <Metric icon={Users} label="Asignados" value={metrics.contactsInPeriod ?? 0} detail={`${metrics.inboundMessages || 0} mensajes medidos`} />
          <Metric icon={MessageCircle} label="Nuevos y pendientes" value={metrics.pending ?? 0} detail={`${metrics.withoutResponse || 0} sin respuesta`} tone="warning" />
          <Metric icon={Clock3} label="Seguimientos" value={metrics.followUp ?? 0} detail={`${metrics.followUpToday || 0} para hoy · ${metrics.overdueFollowUp || 0} vencidos`} tone="accent" />
          <Metric icon={CheckCircle2} label="Atendidos" value={metrics.attended ?? 0} detail={`${metrics.confirmedResponses || 0} respuestas verificadas`} tone="success" />
          <Metric icon={ShoppingCart} label="Vendidos" value={metrics.sold ?? 0} detail={metrics.contactsInPeriod ? `Conversión ${formatPercent(metrics.conversionRate)}` : "Sin base de conversión"} tone="success" />
          <Metric icon={TrendingUp} label="Respuesta promedio" value={formatDuration(metrics.responseAverageSeconds)} detail={`${formatPercent(metrics.responseUnder15Percent)} antes de 15 min`} tone="primary" />
        </section> : null}

        {channelView !== "all" ? (
          <section aria-label="Indicadores del canal" className="space-y-2">
            {(channelView === "central" ? centralConfigured : individualConfigured) ? (
              <>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <Metric icon={Users} label="Oportunidades" value={data.channelMetrics[channelView]?.opportunities ?? 0} detail="Operación nueva · registros autorizados" />
                  <Metric icon={MessageCircle} label="Respuestas verificadas" value={data.channelMetrics[channelView]?.verifiedResponses ?? 0} detail="Eventos confirmados" tone="success" />
                  <Metric icon={Clock3} label="Sin respuesta verificada" value={data.channelMetrics[channelView]?.withoutVerifiedResponse ?? 0} detail="No implica necesariamente falta de atención" tone="warning" />
                  {channelView === "central" ? (
                    <Metric icon={ShoppingCart} label="Pedidos confirmados" value={data.channelMetrics.central.ordersConfirmedByCustomer ?? 0} detail="Confirmados por el cliente" tone="success" />
                  ) : (
                    <Metric icon={TrendingUp} label="Respuesta promedio" value={data.channelMetrics.individual.responseAverageSeconds == null ? "Sin medición" : formatDuration(data.channelMetrics.individual.responseAverageSeconds)} detail="Solo respuestas verificadas" />
                  )}
                </div>
                {data.channelMetrics.unidentified?.opportunities > 0 ? (
                  <p className="text-xs opacity-70">
                    {data.channelMetrics.unidentified.opportunities} oportunidades sin número empresarial identificado o registrado se mantienen fuera del conteo de ambos canales.
                  </p>
                ) : null}
                <p className="text-xs opacity-60">Totales del canal calculados en el backend sobre registros autorizados; independientes del buscador y del límite de fichas de la tabla.</p>
                {channelView === "individual" && data.channelMetrics.individualByPhone?.length > 1 ? (
                  <div className="rounded-xl border border-base-300 bg-base-100 p-3">
                    <p className="mb-2 text-sm font-semibold">Actividad por número conectado</p>
                    <div className="overflow-x-auto">
                      <table className="table table-xs"><thead><tr><th>ID de número</th><th>Oportunidades</th><th>Respuestas verificadas</th><th>Ventas</th></tr></thead>
                        <tbody>{data.channelMetrics.individualByPhone.map((item) => (
                          <tr key={item.phoneId}><td>{item.phoneId}</td><td>{item.opportunities}</td><td>{item.verifiedResponses}</td><td>{item.sold}</td></tr>
                        ))}</tbody>
                      </table>
                    </div>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="rounded-xl border border-warning/30 bg-warning/10 p-3 text-sm">
                {channelView === "central"
                  ? "El canal central no está configurado. Sus métricas no están disponibles y no se muestran como cero."
                  : "No hay un número individual verificado y autorizado. Sus métricas no están disponibles y no se muestran como cero."}
              </div>
            )}
          </section>
        ) : null}
        {channelView === "all" || (channelView === "central" ? centralConfigured : individualConfigured) ? <section className="rounded-xl border border-base-300 bg-base-100 p-3 text-sm">
          <span className="font-semibold">{contacts.length}</span> contactos en el canal seleccionado, dentro de los registros cargados.
          {data?.coverage?.conversationsTruncated ? " Los resultados están truncados por el límite del backend." : ""}
        </section> : null}
        <section className="p-4 border shadow-sm rounded-2xl border-base-300 bg-base-100">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_250px]">
            <label className="flex items-center gap-2 input input-bordered">
              <Search className="w-4 h-4 opacity-50" />
              <input className="grow" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar nombre, teléfono, origen o etiqueta" />
            </label>
            <select className="select select-bordered" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="all">Todos los contactos</option>
              <option value="claimable">Disponibles para asignar</option>
              <option value="chatbot_orders">Pedidos del bot: confirmar coordinación</option>
              <option value="chatbot_ready">Chatbot: listos para vendedor</option>
              <option value="chatbot_no_response">Chatbot: sin respuesta humana</option>
              <option value="chatbot_assigned">Chatbot: asignados</option>
              <option value="chatbot_human_active">Chatbot: control humano activo</option>
              <option value="followup_today">Seguimientos para hoy</option>
              <option value="overdue">Seguimientos vencidos</option>
              {CRM_STATUS_OPTIONS.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
            </select>
          </div>
          <div className="flex flex-wrap gap-2 mt-3 text-xs opacity-60">
            <span>{contacts.length} contactos visibles</span>
            <span>·</span>
            <span>Los contactos sin estado comercial se muestran como Nuevos dentro de la operación seleccionada.</span>
          </div>
        </section>

        <section className="overflow-hidden border shadow-sm rounded-2xl border-base-300 bg-base-100">
          {loading && !data ? (
            <div className="flex items-center justify-center h-64"><span className="loading loading-spinner loading-lg" /></div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="table table-sm">
                  <thead><tr><th>Contacto</th><th>Última actividad</th><th>Estado</th><th>Chatbot</th><th>Seguimiento</th><th>Espera</th><th>Origen</th><th>Etiquetas</th><th></th></tr></thead>
                  <tbody>
                    {contacts.map((contact) => (
                      <tr key={contact.id} className={isOverdue(contact) ? "bg-error/5" : ""}>
                        <td><div className="font-semibold">{contact.name}</div><div className="text-xs opacity-60">{contact.phone}</div></td>
                        <td>{formatDateTime(contact.lastInboundAt || contact.lastMessageAt)}</td>
                        <td><span className={`badge badge-sm ${CRM_STATUS_TONES[contact.gestionStatus] || "badge-ghost"}`}>{statusLabel(contact.gestionStatus)}</span>{contact.claimable ? <div className="mt-1 badge badge-xs badge-warning">Disponible</div> : null}</td>
                        <td>{contact.chatbotStatus ? <>{contact.chatbotOrderConfirmed ? <div className="badge badge-success badge-sm mb-1">Pedido confirmado · coordinar</div> : null}<span className={`badge badge-sm ${contact.chatbotStatus === "HUMAN_ACTIVE" ? "badge-success" : "badge-info"}`}>{contact.chatbotStatus}</span><div className="mt-1 max-w-40 truncate text-xs opacity-60">{contact.chatbotProduct || "Sin producto"}{contact.chatbotQuantity != null ? ` · ${contact.chatbotQuantity}` : ""}</div><div className="max-w-40 truncate text-xs opacity-60">{contact.chatbotLocality || contact.chatbotTransferReason || ""}</div>{contact.chatbotTransferredAt ? <div className="text-xs opacity-60">{formatDateTime(contact.chatbotTransferredAt)}</div> : null}</> : "—"}</td>
                        <td className={isOverdue(contact) ? "font-semibold text-error" : ""}>{contact.followUpAt ? formatDateTime(contact.followUpAt) : "—"}</td>
                        <td>{operationalWaitingLabel(contact)}</td>
                        <td><div>{contact.source || "—"}</div><div className="max-w-40 text-xs truncate opacity-60">{contact.campaign || ""}</div></td>
                        <td><div className="flex flex-wrap gap-1 max-w-44">{contact.labels?.slice(0, 3).map((label) => <span className="badge badge-xs badge-outline" key={label}>{label}</span>)}</div></td>
                        <td><button className="btn btn-xs btn-primary" onClick={() => openContact(contact.id)}>Gestionar</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="divide-y md:hidden divide-base-300">
                {contacts.map((contact) => (
                  <button key={contact.id} className="w-full p-4 text-left" onClick={() => openContact(contact.id)}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0"><div className="font-semibold truncate">{contact.name}</div><div className="text-xs opacity-60">{contact.phone}</div></div>
                      <span className={`badge badge-sm ${CRM_STATUS_TONES[contact.gestionStatus] || "badge-ghost"}`}>{statusLabel(contact.gestionStatus)}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 mt-3 text-xs">
                      <span>Actividad: {formatDateTime(contact.lastInboundAt || contact.lastMessageAt)}</span>
                      <span className={isOverdue(contact) ? "text-error font-semibold" : ""}>Seguimiento: {contact.followUpAt ? formatDateTime(contact.followUpAt) : "—"}</span>
                    </div>
                    {contact.chatbotTransferredAt ? <div className="mt-2 text-xs">Transferido: {formatDateTime(contact.chatbotTransferredAt)} · {operationalWaitingLabel(contact)}</div> : null}
                    {contact.claimable ? <div className="flex items-center gap-1 mt-2 text-xs text-warning"><UserPlus className="w-3 h-3" /> Disponible para asignar</div> : null}
                    {contact.chatbotOrderConfirmed ? <div className="badge badge-success badge-sm mt-2">Pedido confirmado · coordinar</div> : null}
                    {contact.chatbotStatus ? <div className="mt-2 text-xs"><span className={`badge badge-xs ${contact.chatbotStatus === "HUMAN_ACTIVE" ? "badge-success" : "badge-info"}`}>{contact.chatbotStatus}</span> {contact.chatbotTransferReason || ""}</div> : null}
                    {isOverdue(contact) ? <div className="flex items-center gap-1 mt-2 text-xs text-error"><AlertTriangle className="w-3 h-3" /> Seguimiento vencido</div> : null}
                  </button>
                ))}
              </div>
              {!contacts.length ? <div className="p-10 text-sm text-center opacity-60">No hay contactos para estos filtros.</div> : null}
            </>
          )}
        </section>

        <p className="pb-4 text-xs text-center opacity-60">
          Los tiempos solo incluyen respuestas confirmadas por Meta o Cloud API. Marcar Atendido manualmente no inventa un tiempo de respuesta.
        </p>
      </div>

      {selectedId ? (
        <CrmContactDetail
          conversationId={selectedId}
          onClose={closeContact}
          onChanged={load}
        />
      ) : null}
    </div>
  );
}
