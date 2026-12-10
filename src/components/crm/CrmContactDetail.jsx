import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  ExternalLink,
  History,
  MessageCircle,
  BadgeDollarSign,
  Bot,
  RefreshCw,
  Send,
  StickyNote,
  UserRound,
  X,
} from "lucide-react";
import {
  addCrmNote,
  assignCrmConversation,
  changeCrmStatus,
  claimCrmConversation,
  completeCrmFollowUp,
  getCrmContactDetail,
  updateCrmClassification,
  updateCrmEconomics,
  retryMetaPurchaseConversion,
  registerWhatsappOpen,
  scheduleCrmFollowUp,
  takeChatbotConversation,
  reactivateChatbotSession,
  sendCentralHumanMessage,
} from "../../services/crmManagement.js";
import {
  CRM_STATUS_OPTIONS,
  CRM_STATUS_TONES,
  dateInputValue,
  formatDateTime,
  formatDuration,
  isOverdue,
  statusLabel,
  whatsappUrl,
} from "../../lib/crmManagement.js";

import {
  CRM_QUALIFICATIONS, CRM_STAGES, CRM_OUTCOMES, CRM_UNQUALIFIED_REASONS,
  CRM_LOSS_REASONS, CRM_CUSTOMER_ZONES,
} from "../../lib/crmClassification.js";

const EMPTY_CLASSIFICATION = {
  crmCustomerZone: "", crmQualification: "", crmUnqualifiedReason: "",
  crmStage: "", crmOutcome: "", crmOutcomeReason: "",
};

const EVENT_LABELS = {
  contact_created: "Contacto registrado",
  opportunity_created: "Nueva oportunidad de cliente recurrente",
  inbound_message: "Mensaje entrante",
  assigned: "Contacto asignado",
  reassigned: "Contacto reasignado",
  status_changed: "Estado modificado",
  note_created: "Nota creada",
  follow_up_scheduled: "Seguimiento programado",
  follow_up_modified: "Seguimiento modificado",
  follow_up_completed: "Seguimiento completado",
  seller_response: "Respuesta confirmada",
  outbound_message: "Mensaje saliente detectado",
  manual_attention: "Atención manual declarada",
  whatsapp_opened: "WhatsApp abierto",
  marked_sold: "Venta registrada",
  classification_changed: "Clasificación comercial actualizada",
  quote_updated: "Presupuesto actualizado",
  quote_cleared: "Presupuesto eliminado",
  confirmed_revenue_updated: "Facturación confirmada actualizada",
  confirmed_revenue_cleared: "Facturación confirmada eliminada",
  chatbot_transfer: "Transferencia del chatbot",
  chatbot_human_takeover: "Control tomado por vendedor",
  chatbot_reactivated: "Chatbot reactivado por administrador",
};

const CONVERSION_STATUS = {
  not_eligible: ["Pendiente de requisitos", "badge-ghost"],
  configuration_required: ["Falta configuración", "badge-warning"],
  ready_disabled: ["Lista · envíos deshabilitados", "badge-info"],
  ready: ["Lista para enviar", "badge-info"],
  pending: ["Pendiente de envío", "badge-warning"],
  sending: ["Enviando", "badge-warning"],
  retry_pending: ["Reintento pendiente", "badge-warning"],
  failed: ["Error de envío", "badge-error"],
  uncertain: ["Resultado incierto", "badge-warning"],
  test_sent: ["Validada con evento de prueba", "badge-info"],
  sent: ["Enviada a Meta", "badge-success"],
  internal_error: ["Error interno", "badge-error"],
};

const CONVERSION_REQUIREMENT = {
  confirmed_sale: "marcar la oportunidad como vendida",
  confirmed_revenue: "confirmar un importe real mayor que cero",
  currency: "registrar una moneda válida",
  ctwa_clid: "contar con un clic de anuncio de WhatsApp",
  waba_id: "identificar la cuenta de WhatsApp Business del webhook",
  opportunity_id: "contar con un identificador de oportunidad",
  sale_event_time: "registrar la fecha real de la venta confirmada",
  server_confirmation: "registrar la confirmación mediante el backend seguro",
};

function answerText(value) {
  if (value == null || value === "") return "—";
  if (typeof value === "object") return Object.entries(value).filter(([, item]) => item != null && item !== "").map(([key, item]) => `${key}: ${item}`).join(" · ") || "—";
  return String(value);
}

function messageText(message) {
  return String(
    message?.text ||
      message?.textPreview ||
      message?.body ||
      message?.caption ||
      message?.preview ||
      ""
  ).trim();
}

function messageMediaUrl(message) {
  return message?.mediaUrl || message?.media?.url || message?.image?.url || message?.video?.url || message?.document?.url || "";
}

function money(value, currency = "ARS") {
  return value === null || value === undefined ? "—" : new Intl.NumberFormat("es-AR", { style: "currency", currency }).format(Number(value));
}

function Section({ title, icon: Icon, children }) {
  return (
    <section className="p-4 border shadow-sm rounded-2xl border-base-300 bg-base-100">
      <div className="flex items-center gap-2 mb-3 font-semibold">
        {Icon ? <Icon className="w-4 h-4" /> : null}
        {title}
      </div>
      {children}
    </section>
  );
}

export default function CrmContactDetail({
  conversationId,
  onClose,
  onChanged,
  isAdmin = false,
  vendors = [],
}) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [humanDraft, setHumanDraft] = useState("");
  const [humanSendPending, setHumanSendPending] = useState(false);
  const [humanRequestId, setHumanRequestId] = useState(null);
  const [followUpAt, setFollowUpAt] = useState("");
  const [followUpNote, setFollowUpNote] = useState("");
  const [status, setStatus] = useState("nuevo");
  const [reason, setReason] = useState("");
  const [classification, setClassification] = useState(EMPTY_CLASSIFICATION);
  const [quoteAmount, setQuoteAmount] = useState("");
  const [quoteAt, setQuoteAt] = useState("");
  const [revenueAmount, setRevenueAmount] = useState("");
  const [revenueAt, setRevenueAt] = useState("");
  const [vendorKey, setVendorKey] = useState("");

  const load = useCallback(async () => {
    if (!conversationId) return;
    setLoading(true);
    setError("");
    try {
      const data = await getCrmContactDetail(conversationId);
      setDetail(data);
      setStatus(data?.conversation?.gestionStatus || "nuevo");
      setClassification(Object.fromEntries(Object.keys(EMPTY_CLASSIFICATION).map((key) => [key, data?.conversation?.[key] || ""])));
      setQuoteAmount(data?.conversation?.crmQuoteAmount ?? "");
      setQuoteAt(dateInputValue(data?.conversation?.crmQuoteAt));
      setRevenueAmount(data?.conversation?.crmConfirmedRevenueAmount ?? "");
      setRevenueAt(dateInputValue(data?.conversation?.crmConfirmedRevenueAt));
      setFollowUpAt(dateInputValue(data?.conversation?.followUpAt));
      setFollowUpNote(data?.conversation?.followUpNote || "");
      setVendorKey(
        data?.conversation?.assignedToUid || data?.conversation?.assignedToEmail || ""
      );
    } catch (loadError) {
      setError(loadError?.message || "No se pudo cargar el contacto.");
    } finally {
      setLoading(false);
    }
  }, [conversationId]);

  useEffect(() => {
    load();
  }, [load]);

  const sendHumanDraft = async () => {
    if (!conversationId || !humanDraft.trim() || humanSendPending) return;
    const requestId = humanRequestId || crypto.randomUUID().replace(/-/g, "");
    setHumanRequestId(requestId);
    setHumanSendPending(true);
    setError("");
    try {
      const result = await sendCentralHumanMessage(conversationId, humanDraft, requestId);
      if (result?.duplicate) throw new Error("El envío ya fue procesado o está pendiente. Actualizá antes de repetirlo.");
      setHumanDraft("");
      setHumanRequestId(null);
      await load();
      onChanged?.();
    } catch (err) {
      setError(err?.message || "No se pudo enviar el mensaje.");
      // Ante una respuesta incierta, no reenviar automáticamente un texto duplicado.
    } finally {
      setHumanSendPending(false);
    }
  };

  const conversation = detail?.conversation;
  const overdue = isOverdue(conversation);
  const changeClassification = (key, value) => setClassification((previous) => ({
    ...previous, [key]: value,
    ...(key === "crmQualification" && value !== "No calificado" ? { crmUnqualifiedReason: "" } : {}),
    ...(key === "crmOutcome" && !["Perdido", "Congelado"].includes(value) ? { crmOutcomeReason: "" } : {}),
  }));
  const classificationDirty = Boolean(conversation) && Object.keys(EMPTY_CLASSIFICATION).some((key) =>
    classification[key] !== (conversation[key] || "")
  );
  const selectedVendor = useMemo(
    () => vendors.find((vendor) => (vendor.uid || vendor.email) === vendorKey),
    [vendorKey, vendors]
  );

  const runAction = async (callback) => {
    setBusy(true);
    setError("");
    try {
      await callback();
      await load();
      onChanged?.();
    } catch (actionError) {
      setError(actionError?.message || "No se pudo completar la acción.");
    } finally {
      setBusy(false);
    }
  };

  const openWhatsapp = async () => {
    const url = whatsappUrl(conversation?.phone);
    if (!url) {
      setError("El contacto no tiene un teléfono válido.");
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
    await runAction(() => registerWhatsappOpen(conversationId));
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-stretch justify-end bg-black/55" data-testid="crm-contact-detail">
      <button className="hidden flex-1 cursor-default md:block" onClick={onClose} aria-label="Cerrar" />
      <aside className="flex flex-col w-full h-full max-w-5xl shadow-2xl bg-base-200">
        <header className="flex items-center justify-between gap-3 p-3 border-b md:p-4 border-base-300 bg-base-100">
          <div className="flex items-center min-w-0 gap-3">
            <button className="btn btn-sm btn-ghost btn-square md:hidden" onClick={onClose} aria-label="Volver">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="flex items-center justify-center rounded-full w-11 h-11 bg-primary/10 text-primary">
              <UserRound className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-semibold truncate">{conversation?.name || "Ficha del contacto"}</h2>
              <p className="text-xs truncate opacity-60">{conversation?.phone || "Sin teléfono"}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button className="btn btn-sm btn-ghost btn-square" onClick={load} disabled={loading} aria-label="Actualizar">
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button className="hidden btn btn-sm btn-ghost btn-square md:inline-flex" onClick={onClose} aria-label="Cerrar">
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        <div className="flex-1 min-h-0 p-3 overflow-y-auto md:p-5">
          {error ? <div className="mb-4 alert alert-error"><span>{error}</span></div> : null}
          {loading && !detail ? (
            <div className="flex items-center justify-center h-64"><span className="loading loading-spinner loading-lg" /></div>
          ) : conversation ? (
            <div className="space-y-4">
              {conversation.readOnlyHistorical ? (
                <div className="alert alert-warning" role="status">
                  <span>Registro histórico de solo consulta. La nueva actividad comercial se gestiona en una oportunidad independiente.</span>
                </div>
              ) : null}
              <section className="p-4 border shadow-sm rounded-2xl border-base-300 bg-base-100">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`badge ${CRM_STATUS_TONES[conversation.gestionStatus] || "badge-ghost"}`}>
                      {statusLabel(conversation.gestionStatus)}
                    </span>
                    {conversation.claimable ? <span className="badge badge-warning">Sin asignar · disponible</span> : null}
                    {overdue ? <span className="badge badge-error">Seguimiento vencido</span> : null}
                    {conversation.hasConfirmedResponse ? <span className="badge badge-success badge-outline">Respuesta verificada</span> : null}
                    {conversation.responseConfirmation === "manual" ? <span className="badge badge-neutral badge-outline">Atención manual</span> : null}
                    {conversation.chatbotStatus ? <span className={`badge badge-outline ${conversation.chatbotStatus === "HUMAN_ACTIVE" ? "badge-success" : "badge-info"}`}>Bot: {conversation.chatbotStatus}</span> : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {conversation.claimable && !conversation.readOnlyHistorical ? (
                      <button className="btn btn-sm btn-warning" disabled={busy} onClick={() => runAction(() => claimCrmConversation(conversationId))}>
                        Asignarme
                      </button>
                    ) : null}
                    {!isAdmin && !conversation.readOnlyHistorical && ["READY_FOR_HUMAN", "ERROR"].includes(conversation.chatbotStatus) ? (
                      <button className="btn btn-sm btn-primary" disabled={busy} onClick={() => runAction(() => takeChatbotConversation(conversationId))}>
                        <UserRound className="w-4 h-4" /> Tomar control
                      </button>
                    ) : null}
                    {isAdmin && !conversation.readOnlyHistorical && ["READY_FOR_HUMAN", "HUMAN_ACTIVE", "ERROR"].includes(conversation.chatbotStatus) && conversation.chatbotLastSessionRevision ? (
                      <button className="btn btn-sm btn-outline" disabled={busy} onClick={() => runAction(() => reactivateChatbotSession(conversationId, conversation.chatbotLastSessionRevision))}>
                        <Bot className="w-4 h-4" /> Reactivar bot
                      </button>
                    ) : null}
                    {!isAdmin && !detail?.centralInbox?.isCentral ? <button className="btn btn-sm btn-success" disabled={busy || conversation.readOnlyHistorical} onClick={openWhatsapp}>
                      <ExternalLink className="w-4 h-4" /> Abrir WhatsApp
                    </button> : null}
                  </div>
                </div>
                <p className="mt-3 text-xs opacity-60">
                  {detail?.centralInbox?.isCentral
                    ? "Canal central: la respuesta desde el CRM requiere habilitación y toma de control. No respondas desde otro número."
                    : "Abrir WhatsApp registra una acción de auditoría, pero no cuenta como respuesta."}
                </p>
              </section>

              <div className="grid gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(320px,0.7fr)]">
                <div className="space-y-4">
                  <Section title="Datos comerciales" icon={UserRound}>
                    <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                      <div><dt className="opacity-60">Vendedor</dt><dd className="font-medium">{conversation.assignedToName || conversation.assignedToEmail || "Sin asignar"}</dd></div>
                      <div><dt className="opacity-60">Zona operativa (WABA)</dt><dd className="font-medium">{conversation.zone || "—"}</dd></div>
                      <div><dt className="opacity-60">Localidad del cliente</dt><dd className="font-medium">{conversation.crmCustomerZone || "Sin identificar"}</dd></div>
                      <div><dt className="opacity-60">Calificación</dt><dd className="font-medium">{conversation.crmQualification || "Sin clasificar"}</dd></div>
                      <div><dt className="opacity-60">Etapa alcanzada</dt><dd className="font-medium">{conversation.crmStage || "Sin registrar"}</dd></div>
                      <div><dt className="opacity-60">Resultado comercial (Excel)</dt><dd className="font-medium">{conversation.crmOutcome || "Sin clasificar"}</dd></div>
                      <div><dt className="opacity-60">Número WABA</dt><dd className="font-mono text-xs">{conversation.wabaDisplay || conversation.wabaPhoneId || "—"}</dd></div>
                      <div><dt className="opacity-60">Origen</dt><dd className="font-medium">{conversation.source || "—"}</dd></div>
                      <div><dt className="opacity-60">Campaña/publicación</dt><dd className="font-medium">{conversation.campaign || "—"}</dd></div>
                      <div><dt className="opacity-60">ID de anuncio (evidencia)</dt><dd className="font-mono text-xs">{conversation.firstReferral?.sourceId || "Sin identificar"}</dd></div>
                      <div><dt className="opacity-60">Presupuesto</dt><dd className="font-medium">{money(conversation.crmQuoteAmount, conversation.crmQuoteCurrency || "ARS")}</dd></div>
                      <div><dt className="opacity-60">Fecha de presupuesto</dt><dd>{formatDateTime(conversation.crmQuoteAt)}</dd></div>
                      {isAdmin ? <div><dt className="opacity-60">Facturación confirmada</dt><dd className="font-medium">{money(conversation.crmConfirmedRevenueAmount, conversation.crmConfirmedRevenueCurrency || "ARS")}</dd></div> : null}
                      <div><dt className="opacity-60">Primera entrada</dt><dd>{formatDateTime(conversation.firstInboundAt)}</dd></div>
                      <div><dt className="opacity-60">Última entrada</dt><dd>{formatDateTime(conversation.lastInboundAt)}</dd></div>
                      <div><dt className="opacity-60">Primera respuesta</dt><dd>{formatDateTime(conversation.firstSellerResponseAt)}</dd></div>
                      <div><dt className="opacity-60">Tiempo confirmado</dt><dd>{formatDuration(conversation.firstResponseTimeSeconds)}</dd></div>
                      <div><dt className="opacity-60">Mensajes entrantes</dt><dd>{conversation.inboundMessageCount || 0}</dd></div>
                      <div><dt className="opacity-60">Respuestas detectadas</dt><dd>{conversation.sellerResponseCount || 0}</dd></div>
                      <div><dt className="opacity-60">Tipo de respuesta</dt><dd>{conversation.responseSource || conversation.responseConfirmation || "Sin confirmar"}</dd></div>
                    </dl>
                    <div className="flex flex-wrap gap-2 mt-4">
                      {conversation.labels?.length ? conversation.labels.map((label) => <span className="badge badge-outline" key={label}>{label}</span>) : <span className="text-sm opacity-60">Sin etiquetas</span>}
                    </div>
                  </Section>

                  <Section title="Conversión de compra en Meta" icon={BadgeDollarSign}>
                    {(() => {
                      const conversion = conversation.metaPurchaseConversion || { status: "not_eligible", missing: [] };
                      const [label, tone] = CONVERSION_STATUS[conversion.status] || [conversion.status || "Sin estado", "badge-ghost"];
                      return <div className="space-y-3 text-sm">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`badge ${tone}`}>{label}</span>
                          {conversion.attempts ? <span className="text-xs opacity-60">Intentos: {conversion.attempts}</span> : null}
                        </div>
                        {conversion.status === "not_eligible" && conversion.missing?.length ? (
                          <p className="opacity-70">No se enviará hasta {conversion.missing.map((item) => CONVERSION_REQUIREMENT[item] || item).join(", ")}.</p>
                        ) : null}
                        {conversion.status === "ready_disabled" ? <p className="opacity-70">La conversión cumple los requisitos, pero el feature flag del backend mantiene bloqueados los envíos reales.</p> : null}
                        {conversion.status === "configuration_required" ? <p className="opacity-70">No hay un dataset o token backend válido para este número/WABA.</p> : null}
                        {conversion.sentAt ? <p>Enviada: {formatDateTime(conversion.sentAt)}</p> : null}
                        {conversion.nextRetryAt ? <p>Próximo reintento permitido: {formatDateTime(conversion.nextRetryAt)}</p> : null}
                        {conversion.errorMessage ? <p className="text-error">{conversion.errorMessage}</p> : null}
                        {conversion.eventId ? <p className="font-mono text-xs break-all opacity-60">event_id: {conversion.eventId}</p> : null}
                        {isAdmin && conversion.canRetry ? <button type="button" className="btn btn-sm btn-outline" disabled={busy} onClick={() => runAction(() => retryMetaPurchaseConversion(conversationId))}>
                          <RefreshCw className="w-4 h-4" /> Reintentar de forma segura
                        </button> : null}
                      </div>;
                    })()}
                  </Section>

                  {conversation.chatbotStatus ? <Section title="Datos reunidos por el chatbot" icon={Bot}>
                    <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                      <div><dt className="opacity-60">Estado</dt><dd className="font-medium">{conversation.chatbotStatus}</dd></div>
                      <div><dt className="opacity-60">Motivo de transferencia</dt><dd className="font-medium">{conversation.chatbotTransferReason || "—"}</dd></div>
                      <div><dt className="opacity-60">Transferido</dt><dd>{formatDateTime(conversation.chatbotTransferredAt)}</dd></div>
                      <div><dt className="opacity-60">Flujo</dt><dd className="font-mono text-xs">{conversation.chatbotFlowId || "—"}{conversation.chatbotFlowVersion ? ` · v${conversation.chatbotFlowVersion}` : ""}</dd></div>
                      <div><dt className="opacity-60">Formulario</dt><dd>{conversation.chatbotFormCompleted ? "Completo" : "Incompleto"}</dd></div>
                      <div><dt className="opacity-60">Pedido por chatbot</dt><dd>{conversation.chatbotOrderConfirmed ? "Confirmado por cliente · pendiente de coordinación" : "Sin confirmación de pedido"}</dd></div>
                      <div><dt className="opacity-60">Último paso</dt><dd className="font-mono text-xs">{conversation.chatbotCurrentQuestionId || "—"}</dd></div>
                      <div><dt className="opacity-60">Producto / servicio</dt><dd className="font-medium">{answerText(conversation.chatbotProduct)}</dd></div>
                      <div><dt className="opacity-60">Cantidad</dt><dd className="font-medium">{answerText(conversation.chatbotQuantity)}</dd></div>
                      <div><dt className="opacity-60">Localidad</dt><dd className="font-medium">{answerText(conversation.chatbotLocality)}</dd></div>
                      <div><dt className="opacity-60">Dirección</dt><dd className="font-medium">{answerText(conversation.chatbotAddress)}</dd></div>
                    </dl>
                    <div className="mt-4 overflow-x-auto"><table className="table table-sm"><thead><tr><th>Campo</th><th>Respuesta</th></tr></thead><tbody>{Object.entries(conversation.chatbotAnswers || {}).map(([key, value]) => <tr key={key}><td className="font-mono text-xs">{key}</td><td className="whitespace-pre-wrap">{answerText(value)}</td></tr>)}</tbody></table></div>
                    {!Object.keys(conversation.chatbotAnswers || {}).length ? <p className="mt-3 text-sm opacity-60">Todavía no hay respuestas estructuradas.</p> : null}
                    <p className="mt-3 text-xs opacity-60">{detail?.centralInbox?.isCentral
                      ? "Número central: el asesor continúa desde el CRM solo cuando se habilita el envío humano, toma control y la ventana de 24 horas sigue abierta."
                      : "Número individual: la atención se realiza desde WhatsApp Business. El CRM recopila estadísticas comerciales sin registrar conversaciones personales."}</p>
                  </Section> : null}

                  {isAdmin && detail?.centralInbox?.isCentral ? <div role="status" className="rounded-xl border border-base-300 bg-base-200 p-3 text-sm">
                    Supervisión administrativa: podés consultar el historial, asignar y reasignar vendedores, pero la toma de control y el envío de mensajes corresponden exclusivamente a vendedores autorizados.
                  </div> : null}
                  {detail?.centralInbox?.isCentral ? <div role="status" className="rounded-xl border border-info/30 bg-info/10 p-3 text-sm">
                    <strong>Chat central.</strong> Solo muestra mensajes comerciales efectivamente registrados. Los mensajes anteriores no se reconstruyen. El envío humano requiere tomar control, una ventana de atención abierta y habilitación explícita del backend.
                  </div> : null}
                  <Section title={detail?.centralInbox?.isCentral ? "Mensajes comerciales disponibles" : "Historial disponible"} icon={MessageCircle}>
                    <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                      {detail.messages?.length ? detail.messages.map((message) => {
                        const outbound = message.direction === "out" || message.from === "agent";
                        const text = messageText(message);
                        const mediaUrl = messageMediaUrl(message);
                        return (
                          <article key={message.id} className={`p-3 border rounded-xl ${outbound ? "ml-6 bg-base-200 border-base-300" : "mr-6 bg-base-100 border-primary/20"}`}>
                            <div className="flex justify-between gap-2 mb-1 text-xs opacity-60">
                              <span>{outbound ? (message.source === "central_cloud_api_bot" ? "Chatbot" : "Vendedor") : "Cliente"}</span>
                              <span>{formatDateTime(message.timestamp || message.createdAt)}</span>
                            </div>
                            <p className="text-sm whitespace-pre-wrap break-words">{text || `[${message.type || "mensaje"}]`}</p>
                            {mediaUrl ? <a className="inline-block mt-2 text-sm link link-primary" href={mediaUrl} target="_blank" rel="noreferrer">Abrir archivo</a> : null}
                          </article>
                        );
                      }) : <p className="text-sm opacity-60">No hay mensajes disponibles.</p>}
                    </div>
                  </Section>

                  {!isAdmin && detail?.centralInbox?.isCentral ? <Section title="Responder desde el número central" icon={Send}>
                    {detail.centralInbox.humanSendEnabled && !conversation.readOnlyHistorical && conversation.chatbotStatus === "HUMAN_ACTIVE" ? <div className="space-y-3">
                      <label htmlFor="central-human-draft" className="block text-sm opacity-70">Tu mensaje se enviará desde el número central, no desde tu WhatsApp individual.</label>
                      <textarea id="central-human-draft" className="w-full textarea textarea-bordered" rows={3} maxLength={4096} value={humanDraft} onChange={(event) => { setHumanDraft(event.target.value); setHumanRequestId(null); }} placeholder="Escribí al cliente..." disabled={humanSendPending} />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs opacity-60">{humanDraft.length}/4096 · Ventana de 24 horas obligatoria</span>
                        <button className="btn btn-primary btn-sm" onClick={sendHumanDraft} disabled={!humanDraft.trim() || humanSendPending}>
                          <Send className="w-4 h-4" /> {humanSendPending ? "Enviando..." : "Enviar mensaje"}
                        </button>
                      </div>
                    </div> : <p className="text-sm opacity-70">{!detail.centralInbox.humanSendEnabled
                      ? "Envío humano deshabilitado en el backend. Primero hay que validar Meta y autorizar el piloto."
                      : conversation.chatbotStatus !== "HUMAN_ACTIVE"
                        ? "Tomá el control del chatbot antes de responder."
                        : "Esta conversación histórica es de solo lectura."}</p>}
                  </Section> : null}

                  <Section title="Auditoría" icon={History}>
                    <div className="space-y-2 max-h-80 overflow-y-auto">
                      {detail.events?.length ? detail.events.map((event) => (
                        <div className="p-3 text-sm border rounded-xl border-base-300" key={event.id}>
                          <div className="flex flex-wrap justify-between gap-2">
                            <span className="font-medium">{EVENT_LABELS[event.type] || event.type}</span>
                            <span className="text-xs opacity-60">{formatDateTime(event.occurredAt || event.createdAt)}</span>
                          </div>
                          <div className="mt-1 text-xs opacity-60">{event.actorEmail || "Sistema"}</div>
                          {event.responseTimeSeconds != null ? <div className="mt-1 text-xs">Tiempo confirmado: {formatDuration(event.responseTimeSeconds)}</div> : null}
                        </div>
                      )) : <p className="text-sm opacity-60">La auditoría comienza con el despliegue de Gestión CRM.</p>}
                    </div>
                  </Section>
                </div>

                <div className="space-y-4">
                  {!conversation.claimable && !conversation.readOnlyHistorical ? (
                    <Section title="Estado comercial" icon={CheckCircle2}>
                      <select className="w-full select select-bordered" value={status} onChange={(event) => setStatus(event.target.value)} disabled={busy}>
                        {CRM_STATUS_OPTIONS.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                      </select>
                      {status === "no_interesa" ? <textarea className="w-full mt-3 textarea textarea-bordered" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Motivo (opcional)" maxLength={1000} /> : null}
                      <button className="w-full mt-3 btn btn-primary" disabled={busy || status === conversation.gestionStatus} onClick={() => runAction(() => changeCrmStatus(conversationId, status, reason))}>
                        Guardar estado
                      </button>
                    </Section>
                  ) : null}

                  {!conversation.claimable && !conversation.readOnlyHistorical ? (
                    <Section title="Calificación y zona del cliente" icon={UserRound}>
                      <p className="mb-3 text-xs opacity-70">Campos independientes del estado actual y del número de WhatsApp. No registran facturación ni descuentan stock.</p>
                      <div className="space-y-3">
                        <label className="block text-xs font-medium">Localidad real del cliente
                          <input list="crm-customer-zones" className="w-full mt-1 input input-bordered" maxLength={160} value={classification.crmCustomerZone} onChange={(event) => changeClassification("crmCustomerZone", event.target.value)} placeholder="Sin identificar (dejalo vacío)" disabled={busy} />
                        </label>
                        <datalist id="crm-customer-zones">{CRM_CUSTOMER_ZONES.map((zone) => <option key={zone} value={zone} />)}</datalist>
                        <label className="block text-xs font-medium">Calificación
                          <select className="w-full mt-1 select select-bordered" value={classification.crmQualification} onChange={(event) => changeClassification("crmQualification", event.target.value)} disabled={busy}>
                            <option value="">Sin clasificar</option>
                            {CRM_QUALIFICATIONS.map((item) => <option key={item} value={item}>{item}</option>)}
                          </select>
                        </label>
                        {classification.crmQualification === "No calificado" ? (
                          <label className="block text-xs font-medium">Motivo no calificado
                            <select className="w-full mt-1 select select-bordered" value={classification.crmUnqualifiedReason} onChange={(event) => changeClassification("crmUnqualifiedReason", event.target.value)} disabled={busy}>
                              <option value="">Sin motivo</option>
                              {CRM_UNQUALIFIED_REASONS.map((item) => <option value={item} key={item}>{item}</option>)}
                            </select>
                          </label>
                        ) : null}
                        <label className="block text-xs font-medium">Etapa alcanzada
                          <select className="w-full mt-1 select select-bordered" value={classification.crmStage} onChange={(event) => changeClassification("crmStage", event.target.value)} disabled={busy}>
                            <option value="">Sin registrar</option>
                            {CRM_STAGES.map((item) => <option value={item} key={item}>{item}</option>)}
                          </select>
                        </label>
                        <label className="block text-xs font-medium">Estado del seguimiento (Excel)
                          <select className="w-full mt-1 select select-bordered" value={classification.crmOutcome} onChange={(event) => changeClassification("crmOutcome", event.target.value)} disabled={busy}>
                            <option value="">Sin clasificar</option>
                            {CRM_OUTCOMES.map((item) => <option value={item} key={item}>{item}</option>)}
                          </select>
                        </label>
                        {["Perdido", "Congelado"].includes(classification.crmOutcome) ? (
                          <label className="block text-xs font-medium">Motivo congelado / perdido
                            <select className="w-full mt-1 select select-bordered" value={classification.crmOutcomeReason} onChange={(event) => changeClassification("crmOutcomeReason", event.target.value)} disabled={busy}>
                              <option value="">Sin motivo</option>
                              {CRM_LOSS_REASONS.map((item) => <option value={item} key={item}>{item}</option>)}
                            </select>
                          </label>
                        ) : null}
                        <button className="w-full btn btn-primary" disabled={busy || !classificationDirty} onClick={() => runAction(() => updateCrmClassification(conversationId, classification))}>
                          {busy ? "Guardando…" : "Guardar clasificación"}
                        </button>
                      </div>
                    </Section>
                  ) : null}

                  {!conversation.claimable && !conversation.readOnlyHistorical ? (
                    <Section title="Presupuesto y facturación" icon={BadgeDollarSign}>
                      <p className="mb-3 text-xs opacity-70">El presupuesto no confirma una venta, no crea pedidos y no modifica stock.</p>
                      <div className="space-y-3">
                        <label className="block text-xs font-medium">Presupuesto (ARS)
                          <input className="w-full mt-1 input input-bordered" type="number" min="0" step="0.01" value={quoteAmount} onChange={(event) => setQuoteAmount(event.target.value)} placeholder="Sin presupuesto" disabled={busy} />
                        </label>
                        <label className="block text-xs font-medium">Fecha de presupuesto
                          <input className="w-full mt-1 input input-bordered" type="datetime-local" value={quoteAt} onChange={(event) => setQuoteAt(event.target.value)} disabled={busy || quoteAmount === ""} />
                        </label>
                        {conversation.crmQuoteSellerEmail ? <p className="text-xs opacity-60">Responsable: {conversation.crmQuoteSellerEmail}</p> : null}
                        <button className={`w-full btn ${quoteAmount === "" ? "btn-error btn-outline" : "btn-primary"}`} disabled={busy || (quoteAmount === "" && conversation.crmQuoteAmount == null)} onClick={() => runAction(() => updateCrmEconomics(conversationId, {
                          kind: "quote", amount: quoteAmount, currency: "ARS",
                          occurredAt: quoteAt ? new Date(quoteAt).toISOString() : null,
                          expectedVersion: conversation.crmEconomicVersion || 0,
                        }))}>{quoteAmount === "" ? "Eliminar presupuesto registrado" : "Guardar presupuesto"}</button>

                        {isAdmin ? <div className="pt-4 mt-4 space-y-3 border-t border-base-300">
                          <p className="text-xs font-semibold">Facturación confirmada (solo administrador)</p>
                          <label className="block text-xs font-medium">Importe confirmado (ARS)
                            <input className="w-full mt-1 input input-bordered" type="number" min="0" step="0.01" value={revenueAmount} onChange={(event) => setRevenueAmount(event.target.value)} placeholder="Sin facturación confirmada" disabled={busy} />
                          </label>
                          <label className="block text-xs font-medium">Fecha real de la venta
                            <input className="w-full mt-1 input input-bordered" type="datetime-local" value={revenueAt} onChange={(event) => setRevenueAt(event.target.value)} disabled={busy || revenueAmount === ""} />
                          </label>
                          <button className={`w-full btn ${revenueAmount === "" ? "btn-error btn-outline" : "btn-success"}`} disabled={busy || (revenueAmount === "" && conversation.crmConfirmedRevenueAmount == null)} onClick={() => runAction(() => updateCrmEconomics(conversationId, {
                            kind: "confirmed_revenue", amount: revenueAmount, currency: "ARS",
                            occurredAt: revenueAt ? new Date(revenueAt).toISOString() : null,
                            expectedVersion: conversation.crmEconomicVersion || 0,
                          }))}>{revenueAmount === "" ? "Eliminar facturación confirmada" : "Guardar facturación confirmada"}</button>
                        </div> : null}
                      </div>
                    </Section>
                  ) : null}

                  {isAdmin && !conversation.claimable && !conversation.readOnlyHistorical ? (
                    <Section title="Asignación" icon={UserRound}>
                      <select className="w-full select select-bordered" value={vendorKey} onChange={(event) => setVendorKey(event.target.value)}>
                        <option value="">Seleccionar vendedor</option>
                        {vendors.map((vendor) => <option value={vendor.uid || vendor.email} key={vendor.uid || vendor.email}>{vendor.name || vendor.email} · {vendor.zone || "Sin zona"}</option>)}
                      </select>
                      <button className="w-full mt-3 btn btn-outline" disabled={busy || !selectedVendor} onClick={() => runAction(() => assignCrmConversation(conversationId, selectedVendor))}>
                        Reasignar
                      </button>
                    </Section>
                  ) : null}

                  {!conversation.claimable && !conversation.readOnlyHistorical ? (
                    <Section title="Seguimiento" icon={Clock3}>
                      <input className="w-full input input-bordered" type="datetime-local" value={followUpAt} onChange={(event) => setFollowUpAt(event.target.value)} />
                      <textarea className="w-full mt-3 textarea textarea-bordered" value={followUpNote} onChange={(event) => setFollowUpNote(event.target.value)} placeholder="Objetivo del seguimiento" maxLength={2000} />
                      <button className="w-full mt-3 btn btn-primary" disabled={busy || !followUpAt} onClick={() => runAction(() => scheduleCrmFollowUp(conversationId, new Date(followUpAt).toISOString(), followUpNote))}>
                        Programar seguimiento
                      </button>
                      {conversation.followUpAt && !conversation.followUpCompleted ? (
                        <button className="w-full mt-2 btn btn-success btn-outline" disabled={busy} onClick={() => runAction(() => completeCrmFollowUp(conversationId))}>
                          Completar seguimiento
                        </button>
                      ) : null}
                      {conversation.followUpAt ? <p className={`mt-3 text-xs ${overdue ? "text-error font-semibold" : "opacity-60"}`}>Programado: {formatDateTime(conversation.followUpAt)}</p> : null}
                    </Section>
                  ) : null}

                  {!conversation.claimable && !conversation.readOnlyHistorical ? (
                    <Section title="Notas internas" icon={StickyNote}>
                      <textarea className="w-full textarea textarea-bordered min-h-28" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Agregar una nota interna" maxLength={4000} />
                      <button className="w-full mt-3 btn btn-outline" disabled={busy || !note.trim()} onClick={() => runAction(async () => { await addCrmNote(conversationId, note); setNote(""); })}>
                        Agregar nota
                      </button>
                      <div className="mt-4 space-y-2 max-h-64 overflow-y-auto">
                        {detail.notes?.map((item) => (
                          <div className="p-3 text-sm border rounded-xl border-base-300" key={item.id}>
                            <p className="whitespace-pre-wrap">{item.text}</p>
                            <p className="mt-2 text-xs opacity-60">{item.createdByEmail || "Sistema"} · {formatDateTime(item.createdAt)}</p>
                          </div>
                        ))}
                      </div>
                    </Section>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
