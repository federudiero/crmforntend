import { useCallback, useEffect, useMemo, useState } from "react";
import { Bot, ClipboardCheck, Clock3, MessageCircle, RefreshCw, Search, Users } from "lucide-react";
import { getCrmDashboard } from "../../services/crmManagement.js";
import { formatDateTime, whatsappUrl } from "../../lib/crmManagement.js";
import { chatbotCategoryLabel, chatbotInboxSummary, filterChatbotContacts, INBOX_FILTERS, inboxCategory } from "../../lib/chatbotInbox.js";
import CrmContactDetail from "./CrmContactDetail.jsx";

const ICONS = { all: MessageCircle, bot: Bot, help: Clock3, orders: ClipboardCheck, human: Users };
const STATUS_TONE = { bot: "badge-info", help: "badge-warning", orders: "badge-success", human: "badge-outline" };

function displayAnswer(value) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "object") return Object.entries(value).map(([key, val]) => `${key}: ${String(val)}`).join(" · ") || "—";
  return String(value);
}

export default function ChatbotInbox({ view = "conversations" }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const ordersOnly = view === "orders";
  const [filter, setFilter] = useState(ordersOnly ? "orders" : "all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [detailId, setDetailId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      // Sin rango temporal, pero el backend aplica el corte de operación actual.
      // El endpoint vigente limita la respuesta a 500 contactos; se informa el límite.
      const result = await getCrmDashboard({ period: "all", seller: "all", status: "all" });
      setData(result);
    } catch (cause) {
      setError(cause?.message || "No fue posible consultar las conversaciones del chatbot.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const contacts = useMemo(() => (data?.contacts || []).filter((contact) => contact && (contact.chatbotStatus || contact.chatbotFlowId || contact.chatbotOrderConfirmed || contact.chatbotTransferredAt)), [data]);
  const summary = useMemo(() => chatbotInboxSummary(contacts), [contacts]);
  const filtered = useMemo(() => filterChatbotContacts(contacts, { tab: filter, query }).sort((a, b) => {
    const t = (row) => new Date(row.chatbotTransferredAt || row.lastInboundAt || row.lastMessageAt || 0).getTime() || 0;
    return t(b) - t(a);
  }), [contacts, filter, query]);
  const selected = filtered.find((item) => item.id === selectedId) || filtered[0] || null;
  const category = selected ? inboxCategory(selected) : null;
  const whatsapp = selected ? whatsappUrl(selected.phone) : null;

  return (
    <div className="space-y-4" data-testid="chatbot-inbox">
      <section className="rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/10 to-base-100 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-primary">{ordersOnly ? "Pedidos" : "Bandeja comercial"}</p>
            <h2 className="mt-1 text-xl font-bold sm:text-2xl">{ordersOnly ? "Pedidos confirmados por clientes" : "Conversaciones y atención prioritaria"}</h2>
            <p className="mt-1 text-sm opacity-70">{ordersOnly ? "Solicitudes con confirmación explícita del cliente. La coordinación y el cierre continúan en la ficha comercial." : "Contactos atendidos por el bot, solicitudes de asesor y transferencias pendientes."}</p>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={load} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Actualizar
          </button>
        </div>
      </section>

      {error ? <div role="alert" className="alert alert-error text-sm">{error}</div> : null}
      {data?.coverage?.conversationsTruncated ? <div role="status" className="alert alert-warning text-sm">El backend limitó las conversaciones consultadas. Esta bandeja podría no mostrar todos los contactos antiguos; hace falta paginación de servidor.</div> : null}
      {!error && !loading && (data?.contacts || []).length === 500 ? <p className="text-xs opacity-60">Se muestran como máximo 500 registros por respuesta del CRM. Los totales de esta bandeja corresponden a los registros cargados.</p> : null}

      {!ordersOnly ? <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
        {INBOX_FILTERS.map(({ id, label }) => {
          const Icon = ICONS[id];
          return <button type="button" key={id} onClick={() => { setFilter(id); setSelectedId(""); }} aria-pressed={filter === id}
            className={`rounded-xl border p-3 text-left transition ${filter === id ? "border-primary bg-primary/10" : "border-base-300 bg-base-100 hover:border-primary/50"}`}>
            <span className="flex items-center gap-2 text-xs opacity-75"><Icon className="h-4 w-4" /> {label}</span>
            <span className="mt-1 block text-xl font-semibold tabular-nums">{loading && !data ? "…" : summary[id]}</span>
          </button>;
        })}
      </div> : <div className="rounded-xl border border-base-300 bg-base-100 p-3 text-sm"><strong>{summary.orders || 0}</strong> pedido(s) confirmado(s) en los registros cargados. Confirmación del cliente no implica pago, entrega ni venta cerrada.</div>}

      <div className="grid min-h-[520px] gap-3 lg:grid-cols-[minmax(280px,0.85fr)_minmax(0,1.35fr)]">
        <section className="min-w-0 overflow-hidden rounded-2xl border border-base-300 bg-base-100">
          <div className="border-b border-base-300 p-3">
            <label className="input input-bordered flex w-full items-center gap-2">
              <Search className="h-4 w-4 opacity-60" />
              <input className="min-w-0 grow" value={query} onChange={(event) => { setQuery(event.target.value); setSelectedId(""); }} placeholder="Buscar cliente, teléfono o producto" aria-label="Buscar conversaciones" />
            </label>
            <p className="mt-2 text-xs opacity-60">{filtered.length} contacto(s) en esta vista</p>
          </div>
          <div className="max-h-[670px] overflow-y-auto divide-y divide-base-300">
            {loading && !data ? <p className="p-6 text-sm opacity-60">Cargando contactos…</p> : null}
            {!loading && !filtered.length ? <p className="p-6 text-sm opacity-60">No hay contactos del chatbot para este filtro. Los mensajes no se generan artificialmente.</p> : null}
            {filtered.map((contact) => {
              const active = selected?.id === contact.id;
              const contactCategory = inboxCategory(contact);
              return <button type="button" key={contact.id} onClick={() => setSelectedId(contact.id)} aria-pressed={active}
                className={`w-full p-3 text-left hover:bg-base-200 ${active ? "bg-primary/10" : ""}`}>
                <div className="flex items-start justify-between gap-2">
                  <span className="min-w-0 truncate font-semibold">{contact.name || contact.phone || "Contacto sin nombre"}</span>
                  <span className={`badge badge-xs shrink-0 ${STATUS_TONE[contactCategory]}`}>{contactCategory === "orders" ? "Pedido" : contactCategory === "help" ? "Ayuda" : contactCategory === "human" ? "Humano" : "Bot"}</span>
                </div>
                <p className="mt-1 truncate text-xs opacity-65">{contact.chatbotProduct ? displayAnswer(contact.chatbotProduct) : (contact.chatbotTransferReason || "Sin producto registrado")}</p>
                <div className="mt-2 flex justify-between gap-2 text-xs opacity-60"><span className="truncate">{contact.assignedToName || "Sin vendedor asignado"}</span><span>{contact.chatbotTransferredAt ? formatDateTime(contact.chatbotTransferredAt) : ""}</span></div>
              </button>;
            })}
          </div>
        </section>

        <section className="min-w-0 rounded-2xl border border-base-300 bg-base-100 p-4 sm:p-5">
          {!selected ? <div className="flex min-h-80 flex-col items-center justify-center gap-3 text-center opacity-60"><Bot className="h-10 w-10" /><p>Seleccioná un contacto para ver el estado y los datos recopilados.</p></div> : <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0"><h3 className="text-lg font-bold">{selected.name || "Contacto"}</h3><p className="text-sm opacity-60">{selected.phone || "Teléfono no registrado"}</p></div>
              <span className={`badge ${STATUS_TONE[category]}`}>{chatbotCategoryLabel(selected)}</span>
            </div>
            <div className="grid gap-3 rounded-xl bg-base-200 p-3 text-sm sm:grid-cols-2">
              <div><p className="text-xs opacity-60">Producto / servicio</p><p className="font-semibold">{displayAnswer(selected.chatbotProduct)}</p></div>
              <div><p className="text-xs opacity-60">Cantidad</p><p className="font-semibold">{displayAnswer(selected.chatbotQuantity)}</p></div>
              <div><p className="text-xs opacity-60">Localidad</p><p className="font-semibold">{displayAnswer(selected.chatbotLocality)}</p></div>
              <div><p className="text-xs opacity-60">Dirección</p><p className="font-semibold break-words">{displayAnswer(selected.chatbotAddress)}</p></div>
              <div><p className="text-xs opacity-60">Vendedor responsable</p><p className="font-semibold">{selected.assignedToName || "Pendiente de asignación"}</p></div>
              <div><p className="text-xs opacity-60">Origen publicitario</p><p className="font-semibold">{selected.campaign || selected.source || "Sin atribución verificada"}</p></div>
            </div>
            {selected.chatbotOrderConfirmed ? <div className="alert alert-success text-sm">Pedido confirmado por el cliente. Pendiente de coordinación o cierre comercial según el estado del CRM.</div> : null}
            {selected.chatbotTransferReason ? <p className="text-sm"><strong>Motivo de derivación:</strong> {selected.chatbotTransferReason}</p> : null}
            <div className="rounded-xl border border-dashed border-base-300 p-3 text-sm">
              <p className="font-semibold">Seguimiento de la conversación</p>
              <p className="mt-1 opacity-70">Esta vista muestra información comercial estructurada. El CRM no debe inventar mensajes ni reconstruir chats cuando el backend solo dispone de metadatos.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-primary btn-sm" type="button" onClick={() => setDetailId(selected.id)}>Abrir ficha y gestionar</button>
              {whatsapp ? <a className="btn btn-outline btn-sm" href={whatsapp} target="_blank" rel="noopener noreferrer">Abrir WhatsApp</a> : null}
            </div>
            <p className="text-xs opacity-60">La respuesta humana continúa desde el número central solo cuando el backend habilita el piloto y existe control humano; en los demás casos se atiende desde WhatsApp Business.</p>
          </div>}
        </section>
      </div>

      {detailId ? <CrmContactDetail conversationId={detailId} onClose={() => setDetailId("")} onChanged={load} isAdmin vendors={data?.options?.vendors || []} /> : null}
    </div>
  );
}
